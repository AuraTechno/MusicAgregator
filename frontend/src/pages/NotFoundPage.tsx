import { Link } from "react-router-dom";

import pageStyles from "../styles/page.module.css";

export function NotFoundPage() {
  return (
    <section className={pageStyles.page}>
      <h1 className={pageStyles.title}>404</h1>
      <p className={pageStyles.subtitle}>Страница не найдена.</p>
      <p className={pageStyles.greeting}>
        <Link to="/">Вернуться на главную</Link>
      </p>
    </section>
  );
}