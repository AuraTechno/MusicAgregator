import { AnimatePresence, motion, type Variants } from "framer-motion";
import { Calendar, Contact, Lock, Mail, User, UserRound } from "lucide-react";
import { type ComponentType, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../api/client";
import { ToggleTheme } from "../components/ToggleTheme";
import { Button } from "../components/ui/Button";
import { AppleIcon, GoogleIcon, LogoIcon } from "../components/icons";
import styles from "./AuthPage.module.css";

type AuthMode = "login" | "register";

type IconType = ComponentType<{ size?: string | number; className?: string }>;

type RegisterErrors = Partial<
  Record<"first_name" | "last_name" | "middle_name" | "birth_date" | "email" | "password" | "confirm", string>
>;

type LoginErrors = Partial<Record<"email" | "password", string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PASSWORD_RULES = [
  { test: (v: string) => v.length >= 8, message: "минимум 8 символов" },
  { test: (v: string) => /\d/.test(v), message: "минимум одну цифру" },
  { test: (v: string) => /[A-ZА-ЯЁ]/.test(v), message: "минимум одну заглавную букву" },
] as const;

const containerVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};

const fieldVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.25, ease: "easeOut" } },
};

function ageInYears(birth: string): number | null {
  const d = new Date(birth);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - d.getFullYear();
  if (today.getMonth() < d.getMonth()) {
    age -= 1;
  } else if (today.getMonth() === d.getMonth() && today.getDate() < d.getDate()) {
    age -= 1;
  }
  return age;
}

function maxBirthDate(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 13);
  return d.toISOString().slice(0, 10);
}

interface AuthFieldProps {
  label: string;
  icon?: IconType;
  error?: string;
  shakeKey?: number;
  full?: boolean;
  children: ReactNode;
}

function AuthField({ label, icon: Icon, error, shakeKey, full, children }: AuthFieldProps) {
  const shakeClass =
    shakeKey && shakeKey > 0 ? (shakeKey % 2 === 0 ? styles.shakeA : styles.shakeB) : "";
  const fieldClass = `${styles.field} ${error ? styles.fieldError : ""} ${shakeClass} ${
    full ? styles.fieldFull : ""
  }`;
  return (
    <motion.div variants={fieldVariants} className={fieldClass}>
      <span>{label}</span>
      <div className={styles.inputWrap}>
        {Icon && <Icon size={16} className={styles.inputIcon} />}
        {children}
      </div>
      {error && <span className={styles.fieldErrorText}>{error}</span>}
    </motion.div>
  );
}

function validateRegister(form: {
  first_name: string;
  last_name: string;
  middle_name: string;
  birth_date: string;
  email: string;
  password: string;
  confirm: string;
}): RegisterErrors {
  const errors: RegisterErrors = {};
  if (!form.first_name.trim()) errors.first_name = "Укажите имя";
  if (!form.last_name.trim()) errors.last_name = "Укажите фамилию";
  if (form.middle_name.trim().length > 0 && form.middle_name.trim().length < 2) {
    errors.middle_name = "Слишком короткое";
  }
  if (!form.birth_date) {
    errors.birth_date = "Укажите дату рождения";
  } else {
    const age = ageInYears(form.birth_date);
    if (age === null) errors.birth_date = "Неверная дата";
    else if (age < 13) errors.birth_date = "Минимальный возраст — 13 лет";
  }
  if (!EMAIL_RE.test(form.email.trim())) errors.email = "Укажите корректный email";
  const failedRule = PASSWORD_RULES.find((rule) => !rule.test(form.password));
  if (failedRule) errors.password = `Пароль: ${failedRule.message}`;
  if (form.confirm !== form.password) errors.confirm = "Пароли не совпадают";
  return errors;
}

function validateLogin(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {};
  if (!EMAIL_RE.test(email.trim())) errors.email = "Укажите корректный email";
  if (!password) errors.password = "Введите пароль";
  return errors;
}

export function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode: AuthMode = searchParams.get("tab") === "register" ? "register" : "login";
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [flashDone, setFlashDone] = useState(false);

  const [reg, setReg] = useState({
    first_name: "",
    last_name: "",
    middle_name: "",
    birth_date: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [attempted, setAttempted] = useState(false);
  const [shakeNonce, setShakeNonce] = useState<Record<string, number>>({});

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginErrors, setLoginErrors] = useState<LoginErrors>({});
  const [loginTouched, setLoginTouched] = useState<Set<string>>(() => new Set());
  const [loginAttempted, setLoginAttempted] = useState(false);
  const [loginShake, setLoginShake] = useState<Record<string, number>>({});

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setSearchParams(next === "register" ? { tab: "register" } : {});
  };

  const updateReg = (field: keyof typeof reg, value: string) => {
    setReg((prev) => {
      const next = { ...prev, [field]: value };
      setErrors(validateRegister(next));
      return next;
    });
  };

  const updateLogin = (field: "email" | "password", value: string) => {
    if (field === "email") {
      setLoginEmail(value);
      setLoginErrors(validateLogin(value, loginPassword));
    } else {
      setLoginPassword(value);
      setLoginErrors(validateLogin(loginEmail, value));
    }
  };

  const handleRegisterSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const errs = validateRegister(reg);
    setErrors(errs);
    setAttempted(true);
    setTouched(new Set(Object.keys(reg)));
    if (Object.keys(errs).length > 0) {
      setShakeNonce((prev) => {
        const next = { ...prev };
        for (const key of Object.keys(errs)) next[key] = (next[key] ?? 0) + 1;
        return next;
      });
      return;
    }
    setSubmitting(true);
    try {
      await register({
        email: reg.email.trim(),
        password: reg.password,
        first_name: reg.first_name.trim(),
        last_name: reg.last_name.trim(),
        middle_name: reg.middle_name.trim() || undefined,
        birth_date: reg.birth_date,
      });
      navigate("/app/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Что-то пошло не так, попробуйте ещё раз");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const errs = validateLogin(loginEmail, loginPassword);
    setLoginErrors(errs);
    setLoginAttempted(true);
    setLoginTouched(new Set(["email", "password"]));
    if (Object.keys(errs).length > 0) {
      setLoginShake((prev) => ({
        ...prev,
        ...(errs.email ? { email: (prev.email ?? 0) + 1 } : {}),
        ...(errs.password ? { password: (prev.password ?? 0) + 1 } : {}),
      }));
      return;
    }
    setSubmitting(true);
    try {
      await login({ email: loginEmail, password: loginPassword });
      navigate("/app/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Что-то пошло не так, попробуйте ещё раз");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = () => {
    // TODO: подключить Google OAuth
  };

  const handleApple = () => {
    // TODO: подключить Apple OAuth
  };

  const showError = (field: keyof RegisterErrors) => Boolean(errors[field]) && (attempted || touched.has(field));
  const showLoginError = (field: keyof LoginErrors) =>
    Boolean(loginErrors[field]) && (loginAttempted || loginTouched.has(field));

  const socialBlock = (
    <>
      <div className={styles.divider}>
        <span>или</span>
      </div>
      <div className={styles.socialRow}>
        <button type="button" className={styles.socialBtn} onClick={handleGoogle}>
          <GoogleIcon size={18} className={styles.socialIcon} />
          Google
        </button>
        <button type="button" className={styles.socialBtn} onClick={handleApple}>
          <AppleIcon size={18} className={styles.socialIcon} />
          Apple
        </button>
      </div>
    </>
  );

  const loginBlock = (
    <>
      <h1 className={styles.heading}>С возвращением!</h1>
      <p className={styles.subheading}>Войдите, чтобы управлять релизами</p>
      {error && <p className={styles.error}>{error}</p>}
      <form className={styles.form} onSubmit={handleLoginSubmit} noValidate>
        <motion.div
          className={styles.loginFields}
          variants={containerVariants}
          initial="hidden"
          animate="show"
        >
          <AuthField
            label="Email"
            icon={Mail}
            error={showLoginError("email") ? loginErrors.email : undefined}
            shakeKey={loginShake.email}
          >
            <input
              type="email"
              value={loginEmail}
              onChange={(e) => updateLogin("email", e.target.value)}
              onBlur={() => setLoginTouched((p) => new Set(p).add("email"))}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </AuthField>
          <AuthField
            label="Пароль"
            icon={Lock}
            error={showLoginError("password") ? loginErrors.password : undefined}
            shakeKey={loginShake.password}
          >
            <input
              type="password"
              value={loginPassword}
              onChange={(e) => updateLogin("password", e.target.value)}
              onBlur={() => setLoginTouched((p) => new Set(p).add("password"))}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </AuthField>
        </motion.div>
        <Button type="submit" block disabled={submitting}>
          {submitting ? "Подождите…" : "Войти"}
        </Button>
      </form>
      {socialBlock}
    </>
  );

  const registerBlock = (
    <>
      <h1 className={styles.heading}>Создать аккаунт</h1>
      <p className={styles.subheading}>Присоединяйтесь и распространяйте музыку по всему миру</p>
      {error && <p className={styles.error}>{error}</p>}
      <form className={styles.form} onSubmit={handleRegisterSubmit} noValidate>
        <motion.div
          className={styles.grid}
          variants={containerVariants}
          initial="hidden"
          animate="show"
        >
          <AuthField
            label="Имя"
            icon={User}
            error={showError("first_name") ? errors.first_name : undefined}
            shakeKey={shakeNonce.first_name}
          >
            <input
              type="text"
              value={reg.first_name}
              onChange={(e) => updateReg("first_name", e.target.value)}
              onBlur={() => setTouched((p) => new Set(p).add("first_name"))}
              placeholder="Иван"
              autoComplete="given-name"
              required
            />
          </AuthField>
          <AuthField
            label="Фамилия"
            icon={UserRound}
            error={showError("last_name") ? errors.last_name : undefined}
            shakeKey={shakeNonce.last_name}
          >
            <input
              type="text"
              value={reg.last_name}
              onChange={(e) => updateReg("last_name", e.target.value)}
              onBlur={() => setTouched((p) => new Set(p).add("last_name"))}
              placeholder="Иванов"
              autoComplete="family-name"
              required
            />
          </AuthField>
          <AuthField
            label="Отчество (необязательно)"
            icon={Contact}
            error={showError("middle_name") ? errors.middle_name : undefined}
            shakeKey={shakeNonce.middle_name}
          >
            <input
              type="text"
              value={reg.middle_name}
              onChange={(e) => updateReg("middle_name", e.target.value)}
              onBlur={() => setTouched((p) => new Set(p).add("middle_name"))}
              placeholder="Иванович"
              autoComplete="additional-name"
            />
          </AuthField>
          <AuthField
            label="Дата рождения"
            icon={Calendar}
            error={showError("birth_date") ? errors.birth_date : undefined}
            shakeKey={shakeNonce.birth_date}
          >
            <input
              type="date"
              className={styles.dateInput}
              value={reg.birth_date}
              max={maxBirthDate()}
              onChange={(e) => updateReg("birth_date", e.target.value)}
              onBlur={() => setTouched((p) => new Set(p).add("birth_date"))}
              required
            />
          </AuthField>
          <AuthField
            label="Email"
            icon={Mail}
            full
            error={showError("email") ? errors.email : undefined}
            shakeKey={shakeNonce.email}
          >
            <input
              type="email"
              value={reg.email}
              onChange={(e) => updateReg("email", e.target.value)}
              onBlur={() => setTouched((p) => new Set(p).add("email"))}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </AuthField>
          <AuthField
            label="Пароль"
            icon={Lock}
            error={showError("password") ? errors.password : undefined}
            shakeKey={shakeNonce.password}
          >
            <input
              type="password"
              value={reg.password}
              onChange={(e) => updateReg("password", e.target.value)}
              onBlur={() => setTouched((p) => new Set(p).add("password"))}
              placeholder="Минимум 8 символов"
              autoComplete="new-password"
              required
            />
          </AuthField>
          <AuthField
            label="Подтвердите пароль"
            icon={Lock}
            error={showError("confirm") ? errors.confirm : undefined}
            shakeKey={shakeNonce.confirm}
          >
            <input
              type="password"
              value={reg.confirm}
              onChange={(e) => updateReg("confirm", e.target.value)}
              onBlur={() => setTouched((p) => new Set(p).add("confirm"))}
              placeholder="Повторите пароль"
              autoComplete="new-password"
              required
            />
          </AuthField>
        </motion.div>
        <Button type="submit" block disabled={submitting}>
          {submitting ? "Подождите…" : "Зарегистрироваться"}
        </Button>
      </form>
      {socialBlock}
    </>
  );

  return (
    <div className={styles.page}>
      {!flashDone && (
        <motion.div
          className={styles.flash}
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          onAnimationComplete={() => setFlashDone(true)}
          aria-hidden
        />
      )}

      <motion.div
        className={styles.logoWrap}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: "easeOut", delay: 0.05 }}
      >
        <Link to="/" className={styles.logo}>
          <LogoIcon />
          <span>MusicRelese</span>
        </Link>
      </motion.div>

      <div className={styles.themeWrap}>
        <ToggleTheme />
      </div>

      <motion.div
        className={styles.card}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut", delay: 0.25 }}
      >
        <div className={styles.tabs}>
          <button
            type="button"
            className={mode === "login" ? styles.tabActive : styles.tab}
            onClick={() => switchMode("login")}
          >
            Вход
          </button>
          <button
            type="button"
            className={mode === "register" ? styles.tabActive : styles.tab}
            onClick={() => switchMode("register")}
          >
            Регистрация
          </button>
        </div>

        <div className={styles.content}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mode}
              className={styles.fadeContent}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
            >
              {mode === "login" ? loginBlock : registerBlock}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}