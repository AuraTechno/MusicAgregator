import { ApiError, getToken } from "./client";

export interface UploadResult {
  url: string;
  filename: string;
  size: number;
}

/**
 * Загрузка файла на сервер с прогрессом.
 * Используется XMLHttpRequest, т.к. fetch не умеет трекать upload-прогресс.
 */
export function uploadFile(
  kind: "audio" | "cover",
  file: File,
  onProgress?: (percent: number) => void,
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/uploads/${kind}`);

    const token = getToken();
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as UploadResult);
        } catch {
          reject(new ApiError(xhr.status, "Некорректный ответ сервера"));
        }
        return;
      }
      let detail: unknown = xhr.statusText;
      try {
        const data = JSON.parse(xhr.responseText);
        detail = data.detail ?? detail;
      } catch {
        /* тело не JSON */
      }
      const message = Array.isArray(detail) ? detail.map((d) => d.msg).join("; ") : String(detail);
      reject(new ApiError(xhr.status, message));
    };

    xhr.onerror = () => reject(new ApiError(0, "Сетевая ошибка при загрузке"));
    xhr.onabort = () => reject(new ApiError(0, "Загрузка отменена"));

    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  });
}