"use client";

import { useEffect } from "react";
import HomeClientPage from "@/src/app/home/home-client-page";
import Pagelayout from "@/src/components/layout/page-layout";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { getUserProfile } from "@/src/services/user-service";
import { getUserSetting } from "@/src/services/user-settings-service";

export default function Home() {
  const { setUserProfile, updateUserSettings, setUserSettingUserId } =
    useUserSettingContext();

  useEffect(() => {
    let isMounted = true;

    async function fetchUserData() {
      try {
        const [profileRes, settingRes] = await Promise.all([
          getUserProfile().catch((err) => {
            console.error("Failed to load user profile:", err);
            return null;
          }),
          getUserSetting().catch((err) => {
            console.error("Failed to load user settings:", err);
            return null;
          }),
        ]);

        if (!isMounted) return;

        if (profileRes?.user) {
          setUserProfile(profileRes.user);
          if (profileRes.user.id) {
            setUserSettingUserId(Number(profileRes.user.id));
          }
        }

        if (settingRes?.userSettings) {
          await updateUserSettings(settingRes.userSettings);
        }
      } catch (error) {
        console.error("Failed to load user profile or settings:", error);
      }
    }

    fetchUserData();

    return () => {
      isMounted = false;
    };
  }, [setUserProfile, updateUserSettings, setUserSettingUserId]);

  return (
    <Pagelayout>
      <HomeClientPage />
    </Pagelayout>
  );
}
