"use client";

import { useRef, useState, useTransition, type DragEvent } from "react";
import {
  confirmImportAction,
  previewImportAction,
} from "@/app/(app)/products/import/actions";
import {
  CSV_COLUMNS,
  CSV_MAX_BYTES,
  CSV_TEMPLATE,
  formatBytes,
  validateCsvFile,
} from "@/lib/csv-import";
import type {
  CatalogImportPreview,
  CatalogImportResult,
  ImportRowCounts,
  ImportRowReport,
  ImportRowStatus,
} from "@/lib/types";
import { Button, LinkButton } from "../ui/Button";
import { Alert, Badge } from "../ui/feedback";
import { Icon, type IconName } from "../ui/Icon";
import { Panel } from "../ui/Panel";
import catalog from "./catalog.module.css";
import styles from "./import.module.css";

type Step = "select" | "preview" | "result";
type Filter = "ALL" | ImportRowStatus;

const STATUS: Record<ImportRowStatus, { label: string; tone: "success" | "warning" | "neutral" | "danger" }> = {
  IMPORTED: { label: "Válido", tone: "success" },
  IMPORTED_WITH_WARNINGS: { label: "Con advertencias", tone: "warning" },
  DUPLICATE: { label: "Duplicado", tone: "neutral" },
  REJECTED: { label: "Rechazado", tone: "danger" },
};

const STEPS: { id: Step; label: string }[] = [
  { id: "select", label: "Seleccionar archivo" },
  { id: "preview", label: "Previsualización" },
  { id: "result", label: "Resultado" },
];

/** Filas mostradas por filtro: evita renderizar miles de filas de una vez. */
const MAX_VISIBLE_ROWS = 300;

const numberFormat = new Intl.NumberFormat("es");

function Stats({
  items,
  label,
}: {
  items: { icon: IconName; value: number; label: string; tone: string }[];
  label: string;
}) {
  return (
    <ul
      className={[catalog.stats, items.length === 5 && styles.stats5].filter(Boolean).join(" ")}
      aria-label={label}
    >
      {items.map((item) => (
        <li key={item.label} className={catalog.stat}>
          <span className={`${catalog.statIcon} ${item.tone}`}>
            <Icon name={item.icon} size={19} />
          </span>
          <span className={catalog.statText}>
            <span className={catalog.statValue}>{numberFormat.format(item.value)}</span>
            <span className={catalog.statLabel}>{item.label}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Motivo principal de una fila: errores, luego advertencias; la información solo en duplicados. */
function Reason({ row }: { row: ImportRowReport }) {
  const errors = row.issues.filter((i) => i.severity === "error");
  const warnings = row.issues.filter((i) => i.severity === "warning");
  if (errors.length > 0)
    return <span className={styles.reasonError}>{errors.map((i) => i.message).join(" · ")}</span>;
  if (warnings.length > 0)
    return <span className={styles.reasonWarning}>{warnings.map((i) => i.message).join(" · ")}</span>;
  if (row.status === "DUPLICATE")
    return <span className={styles.reasonMuted}>{row.issues.map((i) => i.message).join(" · ")}</span>;
  return <span className={styles.reasonMuted}>—</span>;
}

function RowsTable({ rows, caption }: { rows: ImportRowReport[]; caption: string }) {
  const visible = rows.slice(0, MAX_VISIBLE_ROWS);
  return (
    <>
      <div className={`${catalog.tableWrap} ${styles.scroll}`}>
        <table className={catalog.table}>
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr>
              <th scope="col">Fila</th>
              <th scope="col">UPC</th>
              <th scope="col">Descripción</th>
              <th scope="col">Estado</th>
              <th scope="col">Motivo</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.lineNumber}>
                <td data-label="Fila" className={styles.lineCell}>
                  {row.lineNumber}
                </td>
                <td data-label="UPC">
                  {row.upcCode ? (
                    <span className={catalog.code}>{row.upcCode}</span>
                  ) : (
                    <span className={catalog.muted}>Sin UPC</span>
                  )}
                </td>
                <td data-label="Descripción">
                  {row.description ?? <span className={catalog.muted}>Sin descripción</span>}
                </td>
                <td data-label="Estado">
                  <Badge tone={STATUS[row.status].tone}>{STATUS[row.status].label}</Badge>
                </td>
                <td data-label="Motivo" className={styles.reason}>
                  <Reason row={row} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > visible.length && (
        <p className={styles.tableNote}>
          Se muestran las primeras {MAX_VISIBLE_ROWS} de {numberFormat.format(rows.length)} filas.
          Use los filtros para acotar el resultado.
        </p>
      )}
    </>
  );
}

const countFor = (rows: ImportRowCounts, filter: Filter): number =>
  ({
    ALL: rows.total,
    IMPORTED: rows.imported,
    IMPORTED_WITH_WARNINGS: rows.importedWithWarnings,
    DUPLICATE: rows.duplicates,
    REJECTED: rows.rejected,
  })[filter];

/**
 * Asistente de importación en tres pasos. El archivo se conserva solo en memoria
 * del navegador entre la previsualización y la confirmación; el servidor no lo
 * almacena. La confirmación reenvía el mismo archivo con el SHA-256 previsualizado.
 */
export function CsvImportWizard() {
  const [step, setStep] = useState<Step>("select");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [error, setError] = useState<{ code: string; message: string }>();
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<CatalogImportPreview | null>(null);
  const [result, setResult] = useState<CatalogImportResult | null>(null);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const chooseFile = (candidate: File | undefined) => {
    setError(undefined);
    if (!candidate) return;
    const problem = validateCsvFile(candidate);
    setFileError(problem ?? undefined);
    setFile(problem ? null : candidate);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    chooseFile(event.dataTransfer.files[0]);
  };

  const reset = () => {
    setStep("select");
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(undefined);
    setFileError(undefined);
    setFilter("ALL");
    if (inputRef.current) inputRef.current.value = "";
  };

  const analyze = () => {
    if (!file || pending) return;
    setError(undefined);
    const form = new FormData();
    form.set("file", file);
    startTransition(async () => {
      const response = await previewImportAction(form);
      if (!response.ok) return setError(response);
      setPreview(response.data);
      setFilter("ALL");
      setStep("preview");
    });
  };

  const confirm = () => {
    if (!file || !preview || pending) return;
    setError(undefined);
    const form = new FormData();
    form.set("file", file);
    form.set("expectedSha256", preview.contentSha256);
    startTransition(async () => {
      const response = await confirmImportAction(form);
      if (!response.ok) return setError(response);
      setResult(response.data);
      setStep("result");
    });
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "plantilla-productos.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const stepIndex = STEPS.findIndex((s) => s.id === step);
  const importable = preview ? preview.rows.imported + preview.rows.importedWithWarnings : 0;

  return (
    <div className={styles.wizard}>
      <ol className={styles.steps} aria-label="Pasos de la importación">
        {STEPS.map((s, i) => (
          <li
            key={s.id}
            className={[styles.step, i === stepIndex && styles.stepActive, i < stepIndex && styles.stepDone]
              .filter(Boolean)
              .join(" ")}
            aria-current={i === stepIndex ? "step" : undefined}
          >
            <span className={styles.stepNumber}>{i < stepIndex ? <Icon name="check" size={13} /> : i + 1}</span>
            <span className={styles.stepLabel}>{s.label}</span>
          </li>
        ))}
      </ol>

      {error && (
        <Alert tone="error" title="No fue posible completar la operación" live>
          {error.message}
          {(error.code === "PREVIEW_MISMATCH" || error.code === "CATALOG_CONFLICT") && (
            <> Vuelva a analizar el archivo para obtener una previsualización actualizada.</>
          )}
        </Alert>
      )}

      {step === "select" && (
        <div className={styles.selectGrid}>
          <Panel title="Archivo CSV" subtitle={`UTF-8 · máximo ${formatBytes(CSV_MAX_BYTES)}`} icon="upload">
            <div
              className={`${styles.dropzone} ${dragging ? styles.dropzoneActive : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
            >
              <span className={styles.dropIcon}>
                <Icon name="upload" size={22} />
              </span>
              <p className={styles.dropTitle}>Arrastre el archivo aquí</p>
              <p className={styles.dropHint}>o selecciónelo desde su equipo</p>
              <input
                ref={inputRef}
                id="csv-file"
                type="file"
                accept=".csv,text/csv"
                className="visually-hidden"
                onChange={(e) => chooseFile(e.target.files?.[0])}
                aria-describedby={fileError ? "csv-file-error" : undefined}
              />
              <Button type="button" variant="secondary" onClick={() => inputRef.current?.click()}>
                <Icon name="fileText" />
                Seleccionar archivo
              </Button>
            </div>

            {fileError && (
              <div id="csv-file-error" style={{ marginTop: 12 }}>
                <Alert tone="error" live>
                  {fileError}
                </Alert>
              </div>
            )}

            {file && (
              <div className={styles.fileCard}>
                <span className={styles.fileIcon}>
                  <Icon name="fileText" size={18} />
                </span>
                <span className={styles.fileMeta}>
                  <span className={styles.fileName} title={file.name}>
                    {file.name}
                  </span>
                  <span className={styles.fileSize}>{formatBytes(file.size)}</span>
                </span>
                <Button type="button" variant="ghost" size="sm" iconOnly aria-label="Quitar archivo" onClick={reset}>
                  <Icon name="x" />
                </Button>
              </div>
            )}

            <div className={styles.actions} style={{ marginTop: 16 }}>
              <Button type="button" variant="primary" onClick={analyze} disabled={!file} loading={pending}>
                <Icon name="search" />
                {pending ? "Analizando…" : "Analizar archivo"}
              </Button>
            </div>
          </Panel>

          <Panel title="Formato esperado" icon="info">
            <ol className={styles.formatList}>
              <li>Primera fila con los encabezados, en este orden:</li>
            </ol>
            <div className={styles.columns}>
              {CSV_COLUMNS.map((column) => (
                <code key={column}>{column}</code>
              ))}
            </div>
            <ul className={styles.formatList}>
              <li>UPC de 12 dígitos, conservando los ceros iniciales.</li>
              <li>Fechas en UTC con formato ISO 8601 (2026-01-15T14:30:00Z).</li>
              <li>La subcategoría debe pertenecer a la categoría indicada.</li>
              <li>Los productos existentes no se sobrescriben ni se eliminan.</li>
            </ul>
            <div className={styles.actions} style={{ marginTop: 16, justifyContent: "flex-start" }}>
              <Button type="button" variant="ghost" onClick={downloadTemplate}>
                <Icon name="download" />
                Descargar plantilla
              </Button>
            </div>
          </Panel>
        </div>
      )}

      {step === "preview" && preview && (
        <>
          <Alert tone="info" title="Previsualización: el catálogo todavía no se ha modificado">
            Resultado previsto para <strong>{preview.sourceName}</strong> ({formatBytes(preview.byteSize)}) con
            el estado actual del catálogo. Al confirmar, todas las validaciones se repiten.
          </Alert>

          {preview.existingBatchId !== null && (
            <Alert tone="warning" title="Este archivo ya fue importado">
              Su contenido coincide con el lote #{preview.existingBatchId}. Confirmar no insertaría registros.
            </Alert>
          )}

          <Stats
            label="Resumen de la previsualización"
            items={[
              { icon: "fileText", value: preview.rows.total, label: "Registros", tone: catalog.stat_blue },
              { icon: "checkCircle", value: preview.rows.imported, label: "Válidos", tone: styles.statSuccess },
              { icon: "warning", value: preview.rows.importedWithWarnings, label: "Con advertencias", tone: catalog.stat_warning },
              { icon: "copy", value: preview.rows.duplicates, label: "Duplicados", tone: styles.statNeutral },
              { icon: "alertCircle", value: preview.rows.rejected, label: "Rechazados", tone: styles.statDanger },
            ]}
          />

          <Panel flush>
            <div className={styles.filters} role="group" aria-label="Filtrar por estado">
              {(["ALL", "IMPORTED", "IMPORTED_WITH_WARNINGS", "DUPLICATE", "REJECTED"] as Filter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={styles.filter}
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                >
                  {f === "ALL" ? "Todos" : STATUS[f].label}
                  <span className={styles.filterCount}>{countFor(preview.rows, f)}</span>
                </button>
              ))}
            </div>
            <RowsTable
              caption="Resultado previsto por fila"
              rows={filter === "ALL" ? preview.rowReports : preview.rowReports.filter((r) => r.status === filter)}
            />
          </Panel>

          <div className={styles.footer}>
            <p className={styles.footerNote}>
              {importable > 0
                ? `Se importarían ${importable} producto${importable === 1 ? "" : "s"}; duplicados y rechazados se omiten.`
                : "No hay registros válidos para importar."}
            </p>
            <div className={styles.actions}>
              <Button type="button" variant="secondary" onClick={reset} disabled={pending}>
                Cancelar
              </Button>
              {(error?.code === "PREVIEW_MISMATCH" || error?.code === "CATALOG_CONFLICT") && (
                <Button type="button" variant="secondary" onClick={analyze} disabled={pending}>
                  <Icon name="refresh" />
                  Analizar de nuevo
                </Button>
              )}
              <Button
                type="button"
                variant="primary"
                onClick={confirm}
                loading={pending}
                disabled={importable === 0 || preview.existingBatchId !== null}
              >
                <Icon name="upload" />
                {pending ? "Importando…" : `Confirmar importación (${importable})`}
              </Button>
            </div>
          </div>
        </>
      )}

      {step === "result" && result && (
        <>
          {result.alreadyImported ? (
            <Alert tone="warning" title={`Resultado definitivo · lote #${result.batchId}`} live>
              El contenido ya había sido importado; no se insertó ningún registro.
            </Alert>
          ) : result.created.products === 0 ? (
            <Alert tone="warning" title={`Importación finalizada · resultado definitivo · lote #${result.batchId}`} live>
              No se registró ningún producto: todas las filas se omitieron o rechazaron (detalle abajo).
            </Alert>
          ) : (
            <Alert tone="success" title={`Importación completada · resultado definitivo · lote #${result.batchId}`} live>
              Se registraron {result.created.products} productos en el catálogo.
            </Alert>
          )}

          {preview &&
            !result.alreadyImported &&
            result.created.products !== preview.rows.imported + preview.rows.importedWithWarnings && (
              <Alert tone="warning" title="El resultado difiere de la previsualización">
                El catálogo cambió entre el análisis y la confirmación; se aplicó el resultado de la
                validación definitiva.
              </Alert>
            )}

          <Stats
            label="Resultado definitivo"
            items={[
              { icon: "checkCircle", value: result.created.products, label: "Importados", tone: styles.statSuccess },
              { icon: "copy", value: result.rows.duplicates, label: "Omitidos (duplicados)", tone: styles.statNeutral },
              { icon: "alertCircle", value: result.rows.rejected, label: "Rechazados", tone: styles.statDanger },
              { icon: "warning", value: result.rows.importedWithWarnings, label: "Con advertencias", tone: catalog.stat_warning },
            ]}
          />

          {result.rowReports.length > 0 && (
            <Panel title="Filas con incidencias" subtitle="Advertencias, duplicados y rechazos registrados en el lote" flush>
              <RowsTable caption="Filas con incidencias del lote importado" rows={result.rowReports} />
            </Panel>
          )}

          <p className={styles.sha}>SHA-256 del archivo: {result.contentSha256}</p>

          <div className={styles.actions}>
            <Button type="button" variant="secondary" onClick={reset}>
              <Icon name="upload" />
              Importar otro archivo
            </Button>
            <LinkButton href="/products" variant="primary">
              <Icon name="layers" />
              Ir al catálogo
            </LinkButton>
          </div>
        </>
      )}
    </div>
  );
}
