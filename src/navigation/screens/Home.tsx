import { useEffect, useState } from "react";
import { Text, ScrollView, Platform, StyleSheet } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function registerForPush(): Promise<string> {
  if (!Device.isDevice) throw new Error("Needs a physical device");

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Default",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let final = existing;
  if (existing !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    final = status;
  }
  if (final !== "granted") throw new Error(`Permission: ${final}`);

  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ??
    Constants?.easConfig?.projectId;
  if (!projectId) throw new Error("No projectId");

  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return data;
}

export default function Home() {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [last, setLast] = useState("");

  useEffect(() => {
    registerForPush()
      .then(setToken)
      .catch((e: Error) => setError(e.message));

    const received = Notifications.addNotificationReceivedListener((n) => {
      console.log("In recieved call back");
      setLast(JSON.stringify(n.request.content, null, 2));
    });
    const tapped = Notifications.addNotificationResponseReceivedListener((r) =>
      console.log("Tapped:", r.notification.request.content.data),
    );

    return () => {
      received.remove();
      tapped.remove();
    };
  }, []);

  return (
    <ScrollView contentContainerStyle={s.c}>
      <Text style={s.h}>Push token</Text>
      <Text selectable style={s.m}>
        {token || error || "Loading…"}
      </Text>
      <Text style={s.h}>Last received</Text>
      <Text style={s.m}>{last || "(none)"}</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  c: { padding: 24, paddingTop: 80, gap: 12 },
  h: { fontSize: 16, fontWeight: "600", marginTop: 16 },
  m: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 12,
  },
});
