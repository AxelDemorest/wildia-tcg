import "server-only";

import { runDeleteAccount, type DeleteAccountInput } from "@/lib/account/delete-account";
import { removeBannerFolder } from "@/lib/profiles/banner-folder";
import { PROFILE_BANNERS_BUCKET } from "@/lib/profiles/banner-url";
import { createServiceClient } from "@/lib/supabase/admin";
import { getUser } from "@/server/auth/require-user";

/**
 * Deletes the signed-in player's account with the service role: nobody else may call
 * delete_player_account. Storage and the database are reached only here.
 */
export function deleteSignedInAccount(input: DeleteAccountInput) {
  return runDeleteAccount(input, {
    getUser,
    deleteAccount: async (userId) => {
      const { error } = await createServiceClient().rpc("delete_player_account", {
        p_user_id: userId,
      });
      return { error };
    },
    removeBanners: (userId) =>
      removeBannerFolder(userId, createServiceClient().storage.from(PROFILE_BANNERS_BUCKET)),
    logError: (error) => console.error("Account deletion failed.", error),
  });
}
