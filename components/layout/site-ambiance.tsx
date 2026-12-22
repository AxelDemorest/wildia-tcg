import { getRequestUser } from "@/server/auth/require-user";
import { getOwnMuteAmbiance } from "@/server/profiles/ambiance";
import { AmbiancePlayer } from "@/components/layout/ambiance-player";

export async function SiteAmbiance() {
  const user = await getRequestUser();
  const muted = user ? await getOwnMuteAmbiance(user.id) : false;
  if (muted) return null;
  return <AmbiancePlayer />;
}
