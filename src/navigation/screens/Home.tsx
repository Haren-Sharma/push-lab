import { useEffect, useState } from "react";
import { Text, ScrollView, Platform, StyleSheet } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";

//this is for notification behaviour when the app is in foreground.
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
    //setting a channel with channelId default, the backend also needs to send channelID
    // Backend must send channelId. Without it, the message lands in
    // expo-notifications' fallback channel (default importance) instead
    // of this one — so no heads-up banner, just the tray.
    await Notifications.setNotificationChannelAsync("default", {
      name: "Default",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  // Reads the current permission state. Never prompts.
  // status: 'granted' | 'denied' | 'undetermined'
  const { status: existing } = await Notifications.getPermissionsAsync();
  let final = existing;
  if (existing !== "granted") {
    // Shows the OS dialog — but ONLY if status is 'undetermined'.
    // If already denied, this returns 'denied' instantly with no dialog
    // and no error. Same on iOS and Android 13+.
    const { status } = await Notifications.requestPermissionsAsync();
    final = status;
  }
  if (final !== "granted") throw new Error(`Permission: ${final}`);

  //the link between our expo server and app
  //when we did eas init it gets configured in our app.json
  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ??
    Constants?.easConfig?.projectId;
  if (!projectId) throw new Error("No projectId");

  //the expo push token which is required for sending push notifications by our backend to our application
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return data;
}

export default function Home() {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [last, setLast] = useState("");
  //this hook is useful whenever a notification is tapped irrespective of the app state
  //it will also work in cold start mode when an app is launched by tapping a notification.
  const lastResponse=Notifications.useLastNotificationResponse();

  useEffect(() => {
    registerForPush()
      .then(setToken)
      .catch((e: Error) => setError(e.message));

    // Fires when a notification ARRIVES while the app is in the foreground.
    // Not in background or killed — your JS is frozen/nonexistent there.
    const received = Notifications.addNotificationReceivedListener((n) => {
      console.log("In recieved call back");
      setLast(
        JSON.stringify(
          {
            title: n.request.content.title,
            body: n.request.content.body,
            data: n.request.content.data,
          },
          null,
          2,
        ),
      );
    });
    //this will fire when the app is in background and notification is tapped
    const tapped = Notifications.addNotificationResponseReceivedListener((r) =>
      console.log("Tapped:", r.notification.request.content.data),
    );

    return () => {
      //removing the listeners
      received.remove();
      tapped.remove();
    };
  }, []);

  useEffect(()=>{
    if (lastResponse) {
      console.log("Tap data:", lastResponse.notification.request.content.data);
    }
  },[lastResponse])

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
