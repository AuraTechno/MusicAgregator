import { AtSign, Mail, Play, Rss } from "lucide-react";
import { Link } from "react-router-dom";

import styles from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={styles.footer}>
      <p className={styles.copy}>© {new Date().getFullYear()} MusicRelese. Все права защищены.</p>
      <div className={styles.links}>
        <a href="#" className={styles.social} aria-label="Instagram">
          <AtSign size={16} />
        </a>
        <a href="#" className={styles.social} aria-label="RSS">
          <Rss size={16} />
        </a>
        <a href="#" className={styles.social} aria-label="YouTube">
          <Play size={16} />
        </a>
        <a href="#" className={styles.social} aria-label="Email">
          <Mail size={16} />
        </a>
        <Link to="#" className={styles.policy}>
          Политика конфиденциальности
        </Link>
      </div>
    </footer>
  );
}