"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  getUserSetting,
  saveUserSetting,
} from "@/src/services/user-settings-service";
import { getUserProfile } from "@/src/services/user-service";
import { UserSettingModel } from "@/src/types/user-setting-model";
import { UserModel } from "@/src/types/user-model";

interface UserSettingContextType {
  pageSize: number;
  projectId: number;
  theme: string;
  userId: number;
  userProfile: UserModel | null;
  userSetting: UserSettingModel;
  setUserProfile: (profile: UserModel | null) => void;
  setUserSettingPageSize: (pageSize: number) => void;
  setUserSettingProjectId: (projectId: number) => void;
  setUserSettingUserId: (userId: number) => void;
  setUserSettingTheme: (theme: string) => void;
  updateUserSettings: (settings: Partial<UserSettingModel>) => Promise<void>;
}

const UserSettingContext = createContext<UserSettingContextType | undefined>(
  undefined,
);

export function UserSettingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [userSetting, setUserSetting] = useState<UserSettingModel>({
    page_size: 25,
    project_id: 0,
    theme: "light",
  } as UserSettingModel);
  const [projectId, setProjectId] = useState<number>(0);
  const [userId, setUserId] = useState<number>(0);
  const [theme, setTheme] = useState<string>("light");
  const [pageSize, setPageSize] = useState<number>(25);
  const [userProfile, setUserProfile] = useState<UserModel | null>(null);
  
  useEffect(() => {
    let isMounted = true;

    async function loadUserData() {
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
            setUserId(Number(profileRes.user.id));
          }
        }

        if (settingRes?.userSettings) {
          const settings = settingRes.userSettings;
          if (settings.page_size) {
            setPageSize(settings.page_size);
          }
          if (settings.project_id) {
            setProjectId(settings.project_id);
          }
          if (settings.theme) {
            setTheme(settings.theme);
          }
          if (settings.user_id) {
            setUserId(settings.user_id);
          }
          setUserSetting(settings);
        }
      } catch (error) {
        console.error("Failed to load user profile or settings:", error);
      }
    }

    loadUserData();

    return () => {
      isMounted = false;
    };
  }, []);

  const updateUserSettings = async (newSettings: Partial<UserSettingModel>) => {
    const updatedSetting: UserSettingModel = {
      ...(userSetting ?? {
        page_size: pageSize,
        project_id: projectId,
        theme: theme,
      }),
      ...newSettings,
    } as UserSettingModel;

    if (newSettings.page_size)
      setPageSize(newSettings.page_size);
    if (newSettings.project_id)
      setProjectId(newSettings.project_id);
    if (newSettings.theme)
      setTheme(newSettings.theme);
    if (newSettings.user_id)
      setUserId(newSettings.user_id);
    setUserSetting(updatedSetting);

    await saveUserSetting(updatedSetting);
  };

  const setUserSettingPageSize = (pageSize: number) => {
    updateUserSettings({ page_size: pageSize }).catch((error) => {
      console.error("Failed to save user setting:", error);
    });
  };

  const setUserSettingProjectId = (projectId: number) => {
    if (!projectId) return;
    setProjectId(Number(projectId));
    updateUserSettings({ project_id: projectId }).catch((error) => {
      console.error("Failed to save user setting:", error);
    });
  };

  const setUserSettingUserId = (userId: number) => {
    if (!userId) return;
    setUserId(Number(userId));
    updateUserSettings({ user_id: userId }).catch((error) => {
      console.error("Failed to save user setting:", error);
    });
  };

  const setUserSettingTheme = (theme: string) => {
    updateUserSettings({ theme }).catch((error) => {
      console.error("Failed to save user setting:", error);
    });
  };

  return (
    <UserSettingContext.Provider
      value={{
        pageSize,
        projectId,
        theme,
        userId,
        userProfile,
        userSetting,
        setUserProfile,
        setUserSettingPageSize,
        setUserSettingProjectId,
        setUserSettingUserId,
        setUserSettingTheme,
        updateUserSettings,
      }}
    >
      {children}
    </UserSettingContext.Provider>
  );
}

export function useUserSettingContext() {
  const context = useContext(UserSettingContext);
  if (context === undefined) {
    throw new Error("useUserSetting must be used within a UserSettingProvider");
  }
  return context;
}
