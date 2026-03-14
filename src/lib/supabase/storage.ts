import { createClient } from './client';

export async function uploadMealImage(
  userId: string,
  mealId: string,
  imageBase64: string
): Promise<string> {
  const supabase = createClient();

  // Base64 to Blob
  const byteCharacters = atob(imageBase64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  const blob = new Blob([byteArray], { type: 'image/jpeg' });

  const path = `${userId}/${mealId}.jpg`;

  const { error } = await supabase.storage
    .from('meal-images')
    .upload(path, blob, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (error) {
    throw new Error(`Bild-Upload fehlgeschlagen: ${error.message}`);
  }

  return path;
}

export async function getMealImageUrl(path: string): Promise<string> {
  const supabase = createClient();
  const { data } = await supabase.storage
    .from('meal-images')
    .createSignedUrl(path, 3600); // 1 hour

  if (!data?.signedUrl) {
    throw new Error('Bild-URL konnte nicht erstellt werden');
  }

  return data.signedUrl;
}
