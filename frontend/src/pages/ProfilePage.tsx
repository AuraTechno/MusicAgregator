import pageStyles from "../styles/page.module.css";

export function ProfilePage() {
  return (
    <section className={pageStyles.page}>
      <h1 className={pageStyles.title}>Профиль</h1>
      <p className={pageStyles.subtitle}>
        Здесь будут имя артиста, аватар, ссылки на соцсети и настройки.
      </p>
    </section>
  );
}