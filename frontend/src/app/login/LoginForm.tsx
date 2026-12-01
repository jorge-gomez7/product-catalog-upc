"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/feedback";
import { controlClass, ControlIcon, Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import type { LoginFormState } from "@/lib/types";
import { loginAction } from "./actions";
import styles from "./login.module.css";

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState<LoginFormState, FormData>(loginAction, {});
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Envío manual: conserva los valores escritos si el login falla (sin reinicio del formulario).
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData();
    formData.set("username", username);
    formData.set("password", password);
    if (next) formData.set("next", next);
    startTransition(() => formAction(formData));
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form} noValidate>
      {state.error && (
        <Alert tone="error" live>
          {state.error}
        </Alert>
      )}

      <Field id="username" label="Usuario" required>
        <ControlIcon icon="mail">
          <input
            id="username"
            name="username"
            type="email"
            autoComplete="username"
            className={controlClass}
            placeholder="usuario@empresa.com"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            aria-invalid={state.error ? true : undefined}
            required
            autoFocus
          />
        </ControlIcon>
      </Field>

      <Field id="password" label="Contraseña" required>
        <div className={styles.passwordWrap}>
          <ControlIcon icon="lock">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              className={controlClass}
              placeholder="Ingrese su contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={state.error ? true : undefined}
              required
            />
          </ControlIcon>
          <button
            type="button"
            className={styles.toggle}
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={showPassword}
          >
            <Icon name={showPassword ? "eyeOff" : "eye"} size={18} />
          </button>
        </div>
      </Field>

      <Button type="submit" variant="primary" size="lg" loading={pending} className={styles.submit}>
        {pending ? "Verificando…" : "Ingresar"}
        {!pending && <Icon name="chevronRight" size={18} />}
      </Button>
    </form>
  );
}
