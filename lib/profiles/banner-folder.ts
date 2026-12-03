const PAGE_SIZE = 100;

type BucketFiles = {
  list: (
    path: string,
    options: { limit: number },
  ) => Promise<{ data: { name: string }[] | null; error: { message: string } | null }>;
  remove: (paths: string[]) => Promise<{ error: { message: string } | null }>;
};

/**
 * Removes every file of a player's folder in the bucket (banners are `<userId>/<file>`, one level
 * deep). Lists a page, removes it, and lists again until the folder is empty; throws on a
 * storage error.
 */
export async function removeBannerFolder(userId: string, bucket: BucketFiles): Promise<void> {
  for (;;) {
    const { data, error } = await bucket.list(userId, { limit: PAGE_SIZE });
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) return;
    const removal = await bucket.remove(data.map((file) => `${userId}/${file.name}`));
    if (removal.error) throw new Error(removal.error.message);
  }
}
