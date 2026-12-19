import { getTranslations } from "next-intl/server";
import { TutorialProvider } from "@/components/tutorial/tutorial-provider";
import type { TutorialLabels } from "@/components/tutorial/tutorial-context";
import { TUTORIAL_STEP_IDS } from "@/lib/tutorial/steps";
import { getRequestUser } from "@/server/auth/require-user";
import { playerTutorialPending } from "@/server/tutorial/progress";

export async function TutorialRoot({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("Tutorial");
  const user = await getRequestUser();
  const autoStart = user ? await playerTutorialPending(user.id) : false;

  const steps: TutorialLabels["steps"] = {};
  for (const id of TUTORIAL_STEP_IDS) {
    steps[id] = {
      title: t(`steps.${id}.title`),
      body: t(`steps.${id}.body`),
      guestTitle: t.has(`steps.${id}.guestTitle`) ? t(`steps.${id}.guestTitle`) : undefined,
      guestBody: t.has(`steps.${id}.guestBody`) ? t(`steps.${id}.guestBody`) : undefined,
    };
  }

  const labels: TutorialLabels = {
    launch: t("launch"),
    skip: t("skip"),
    next: t("next"),
    done: t("done"),
    progress: t("progress", { current: "{current}", total: "{total}" }),
    steps,
  };

  return (
    <TutorialProvider playerId={user?.id ?? null} autoStart={autoStart} labels={labels}>
      {children}
    </TutorialProvider>
  );
}
