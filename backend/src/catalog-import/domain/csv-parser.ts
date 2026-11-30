/**
 * Parser CSV conforme a RFC 4180 (comillas, comillas escapadas, saltos de línea
 * dentro de campos entrecomillados, CRLF/LF).
 *
 * Conserva para cada registro el texto original exacto (`raw`) y la línea física
 * donde comienza, necesarios para la trazabilidad de la importación.
 */
export interface CsvRecord {
  /** Línea física (1-based) donde comienza el registro. */
  lineNumber: number;
  /** Texto original exacto del registro, sin el terminador de línea. */
  raw: string;
  fields: string[];
  /** true si algún campo del registro estaba entrecomillado. */
  hadQuotedFields: boolean;
}

export class CsvSyntaxError extends Error {
  constructor(
    message: string,
    readonly lineNumber: number,
  ) {
    super(`${message} (línea ${lineNumber})`);
    this.name = 'CsvSyntaxError';
  }
}

export function parseCsv(text: string): CsvRecord[] {
  const records: CsvRecord[] = [];
  let fields: string[] = [];
  let field = '';
  let inQuotes = false;
  let hadQuoted = false;
  let fieldStart = true;
  let recordStart = 0;
  let recordLine = 1;
  let line = 1;

  const endRecord = (endIndex: number): void => {
    fields.push(field);
    const raw = text.slice(recordStart, endIndex);
    // Se ignoran líneas completamente vacías (p. ej. salto de línea final).
    if (!(fields.length === 1 && fields[0] === '' && raw === '')) {
      records.push({ lineNumber: recordLine, raw, fields, hadQuotedFields: hadQuoted });
    }
    fields = [];
    field = '';
    hadQuoted = false;
    fieldStart = true;
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (char === '\n') line++;
        field += char;
      }
      continue;
    }

    if (char === '"' && fieldStart) {
      inQuotes = true;
      hadQuoted = true;
      fieldStart = false;
    } else if (char === ',') {
      fields.push(field);
      field = '';
      fieldStart = true;
    } else if (char === '\r' && text[i + 1] === '\n') {
      endRecord(i);
      i++;
      line++;
      recordStart = i + 1;
      recordLine = line;
    } else if (char === '\n') {
      endRecord(i);
      line++;
      recordStart = i + 1;
      recordLine = line;
    } else {
      field += char;
      fieldStart = false;
    }
  }

  if (inQuotes) {
    throw new CsvSyntaxError('Comillas sin cerrar al final del archivo', recordLine);
  }
  if (recordStart < text.length || field !== '' || fields.length > 0) {
    endRecord(text.length);
  }

  return records;
}
