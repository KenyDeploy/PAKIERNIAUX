import { supabase } from "./supabase";

export const MAX_PROGRESS_PHOTOS = 240;
const MAX_BYTES = 250 * 1024;
const bucket = "pakiernia-progress";

export async function compressProgressPhoto(file) {
  if (!file?.size || file.size > 25 * 1024 * 1024) throw new Error("Wybierz zdjęcie do 25 MB.");
  const suffix = file.name?.split(".").at(-1)?.toLowerCase();
  const inferred = { jpg:"image/jpeg", jpeg:"image/jpeg", png:"image/png", webp:"image/webp", heic:"image/heic", heif:"image/heif" }[suffix];
  const type = file.type && file.type !== "application/octet-stream" ? file.type : inferred;
  if (!["image/jpeg","image/png","image/webp","image/heic","image/heif"].includes(type)) throw new Error("Wybierz zdjęcie JPG, PNG, WebP lub HEIF.");
  const url = URL.createObjectURL(file.type === type ? file : file.slice(0,file.size,type));
  try {
    const image = new Image(); image.src = url;
    try { await image.decode(); } catch { throw new Error("Nie można odczytać zdjęcia. Wybierz JPG, PNG lub WebP."); }
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context || !image.naturalWidth || !image.naturalHeight) throw new Error("Nie można przygotować zdjęcia.");
    for (const limit of [1440,1080,800,600]) {
      const ratio = Math.min(1, limit / Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width = Math.max(1,Math.round(image.naturalWidth * ratio));
      canvas.height = Math.max(1,Math.round(image.naturalHeight * ratio));
      context.fillStyle = "#101216"; context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(image,0,0,canvas.width,canvas.height);
      for (const quality of [.84,.69,.52]) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve,"image/jpeg",quality));
        if (blob?.size && blob.size <= MAX_BYTES) return blob;
      }
    }
    throw new Error("Nie udało się zmniejszyć zdjęcia.");
  } finally { URL.revokeObjectURL(url); }
}

function openDevicePhotos() {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open("pakiernia-progress-local",1);
    request.onupgradeneeded = () => request.result.createObjectStore("photos");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Nie można otworzyć przechowalni zdjęć urządzenia."));
  });
}
async function devicePhoto(mode, action) {
  const db = await openDevicePhotos();
  try {
    return await new Promise((resolve,reject) => {
      const transaction = db.transaction("photos",mode);
      const request = action(transaction.objectStore("photos"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error || new Error("Błąd zapisu lokalnego zdjęcia."));
    });
  } finally { db.close(); }
}

function privatePath(photo, owner) {
  if (typeof photo.path !== "string" || !photo.path.startsWith(`${owner || "local"}/`)) throw new Error("To zdjęcie jest przypisane do innego konta.");
  return photo.path;
}

export async function saveProgressPhoto(owner, photo, blob) {
  const path = privatePath(photo, owner);
  if (!owner) {
    const bytes = await blob.arrayBuffer();
    return devicePhoto("readwrite", store => store.put(bytes,path));
  }
  const { error } = await supabase.storage.from(bucket).upload(path,blob,{ contentType:"image/jpeg",upsert:false,cacheControl:"60" });
  if (error) throw new Error("Nie zapisano zdjęcia. Sprawdź połączenie oraz limit zdjęć i spróbuj ponownie.");
}
export async function openProgressPhoto(owner, photo) {
  const path = privatePath(photo, owner);
  if (!owner) {
    const stored = await devicePhoto("readonly", store => store.get(path));
    if (!stored) throw new Error("Brak lokalnego pliku zdjęcia.");
    const url = URL.createObjectURL(stored instanceof Blob ? stored : new Blob([stored],{type:"image/jpeg"}));
    return { url, dispose: () => URL.revokeObjectURL(url) };
  }
  const { data,error } = await supabase.storage.from(bucket).createSignedUrl(path,90);
  if (error || !data?.signedUrl) throw new Error("Nie udało się otworzyć prywatnego zdjęcia.");
  return { url:data.signedUrl };
}
export async function removeProgressPhoto(owner, photo) {
  const path = privatePath(photo, owner);
  if (!owner) return devicePhoto("readwrite", store => store.delete(path));
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) throw new Error("Nie udało się usunąć zdjęcia. Spróbuj ponownie po połączeniu.");
}
