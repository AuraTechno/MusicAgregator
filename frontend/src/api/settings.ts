import { api } from "./client";

export interface PublicSettings {
  price_per_release: number;
  price_unlimited_subscription: number;
  price_express_moderation: number;
  max_audio_size_mb: number;
  max_cover_size_mb: number;
  cover_max_size_mb: number;
  max_releases_per_day: number;
  platform_name: string;
  support_email: string;
  release_terms_text: string;
  license_link: string;
}

export const FALLBACK_SETTINGS: PublicSettings = {
  price_per_release: 500,
  price_unlimited_subscription: 2500,
  price_express_moderation: 300,
  max_audio_size_mb: 200,
  max_cover_size_mb: 10,
  cover_max_size_mb: 10,
  max_releases_per_day: 5,
  platform_name: "MusicDistro",
  support_email: "support@domain.ru",
  release_terms_text:
    "# Условия загрузки релиза\n\n" +
    "**Важно:** Загружая релиз, вы подтверждаете, что:\n\n" +
    "1. Вы являетесь правообладателем всего контента\n" +
    "2. Ваш релиз не нарушает авторские права третьих лиц\n" +
    "3. Вы согласны с [лицензионным соглашением](/license)\n\n" +
    "**Запрещено:**\n" +
    "- Загружать контент с нецензурной лексикой (если не указано)\n" +
    "- Использовать чужие инструменталы без разрешения\n" +
    "- Загружать релизы с низким качеством звука\n\n" +
    "Подробнее в лицензионном соглашении.",
  license_link: "https://domain.ru/license",
};

export function getPublicSettings(): Promise<Partial<PublicSettings>> {
  return api.get<Partial<PublicSettings>>("/settings/public");
}