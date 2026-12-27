import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Platform, RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { COLORS } from "../../../constants/colors";
import { apiRequest } from "../../../services/api";

export default function SplitBillsScreen() {
  const { getToken } = useAuth();
  const [groups, setGroups] = useState([]);
  const [notificationsAvailable, setNotificationsAvailable] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [joinCode, setJoinCode] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const groupData = await apiRequest(getToken, "/split/groups");
      setGroups(groupData.groups || []);
    } catch (error) {
      Alert.alert("Could not load groups", error.message);
      return;
    }

    if (notificationsAvailable === false) return;
    try {
      const notificationData = await apiRequest(getToken, "/notifications");
      setNotificationsAvailable(true);
      setUnreadCount((notificationData.notifications || []).filter((item) => !item.read_at).length);
    } catch (error) {
      if (error.status === 404) {
        setNotificationsAvailable(false);
        setUnreadCount(0);
        console.warn("Notifications are not available on the deployed backend yet.");
      } else {
        console.error("Could not load notifications:", error);
      }
    }
  }, [getToken, notificationsAvailable]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    let active = true;
    async function registerNotifications() {
      try {
        if (notificationsAvailable !== true) return;
        if (Platform.OS !== "android") return;
        try {
          await Notifications.setNotificationChannelAsync("default", {
            name: "Split bill updates",
            importance: AndroidImportance.DEFAULT,
          });
        } catch (error) {
          console.warn(
            "Could not configure the Android notification channel; continuing with the system default:",
            error.message
          );
        }
        const current = await Notifications.getPermissionsAsync();
        const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
        if (!active || !permission.granted) return;
        const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
        if (!projectId) throw new Error("Expo project ID is missing; push notifications cannot be registered.");
        const { data: pushToken } = await Notifications.getExpoPushTokenAsync({ projectId });
        if (active) {
          await apiRequest(getToken, "/notifications/device", {
            method: "POST",
            body: JSON.stringify({ pushToken }),
          });
        }
      } catch (error) {
        console.error("Notification setup failed:", error);
        if (active) {
          Alert.alert(
            "Push notifications unavailable",
            "Group invitations are still saved in your in-app Notifications. Check your Expo and Android FCM configuration to enable device push."
          );
        }
      }
    }

    registerNotifications();
    return () => {
      active = false;
    };
  }, [getToken, notificationsAvailable]);

  async function joinGroup() {
    if (!joinCode.trim()) return;
    try {
      await apiRequest(getToken, "/split/groups/join", {
        method: "POST",
        body: JSON.stringify({ inviteCode: joinCode.trim() }),
      });
      setJoinCode("");
      await load();
      Alert.alert("Joined", "You joined the split group.");
    } catch (error) {
      Alert.alert("Could not join", error.message);
    }
  }

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.primary} />}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Split bills</Text>
          <Text style={styles.subtitle}>Share expenses with friends</Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[styles.notifications, notificationsAvailable === false && styles.notificationsDisabled]}
            accessibilityLabel="Open notifications"
            onPress={() => notificationsAvailable === false
              ? Alert.alert("Notifications unavailable", "Deploy the updated backend to enable split-bill notifications.")
              : router.push("/(root)/notification-center")}
          >
            <Ionicons name="notifications-outline" size={21} color={COLORS.primary} />
            {unreadCount > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text></View>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.add} accessibilityLabel="Create split-bill group" onPress={() => router.push("/(root)/create-group")}>
            <Ionicons name="add" size={22} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      </View>
      <View style={styles.joinCard}>
        <Text style={styles.joinTitle}>Join with invitation code</Text>
        <View style={styles.joinRow}>
          <TextInput style={styles.joinInput} value={joinCode} onChangeText={setJoinCode} placeholder="Enter code" placeholderTextColor={COLORS.textLight} autoCapitalize="characters" />
          <TouchableOpacity style={styles.joinButton} onPress={joinGroup}><Text style={styles.joinButtonText}>Join</Text></TouchableOpacity>
        </View>
      </View>
      <Text style={styles.sectionTitle}>My groups</Text>
      {groups.length === 0 ? (
        <TouchableOpacity style={styles.empty} onPress={() => router.push("/(root)/create-group")}>
          <Ionicons name="people-outline" size={32} color={COLORS.textLight} />
          <Text style={styles.emptyText}>Create a group and choose friends from your contacts.</Text>
          <Text style={styles.createLink}>Create group</Text>
        </TouchableOpacity>
      ) : groups.map((group) => (
        <TouchableOpacity key={group.id} style={styles.groupCard} onPress={() => router.push({ pathname: "/(root)/group-details", params: { groupId: group.id } })}>
          <View style={styles.groupIcon}><Ionicons name="people" size={20} color={COLORS.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.groupName}>{group.name}</Text>
            <Text style={styles.groupMeta}>{group.member_count} members · {group.invite_code}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.textLight} />
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 18, paddingBottom: 30 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: "700" },
  subtitle: { color: COLORS.textLight, marginTop: 4 },
  add: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  notifications: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, alignItems: "center", justifyContent: "center" },
  notificationsDisabled: { opacity: 0.55 },
  badge: { position: "absolute", top: -3, right: -3, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: COLORS.expense, alignItems: "center", justifyContent: "center", paddingHorizontal: 3 },
  badgeText: { color: COLORS.white, fontSize: 9, fontWeight: "700" },
  joinCard: { backgroundColor: COLORS.card, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, padding: 14, marginBottom: 22 },
  joinTitle: { color: COLORS.text, fontSize: 13, fontWeight: "700", marginBottom: 10 },
  joinRow: { flexDirection: "row", gap: 8 },
  joinInput: { flex: 1, height: 46, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, color: COLORS.text, backgroundColor: COLORS.surface, paddingHorizontal: 12 },
  joinButton: { width: 68, height: 46, borderRadius: 12, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  joinButtonText: { color: COLORS.white, fontWeight: "700" },
  sectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: "700", marginBottom: 12 },
  empty: { minHeight: 150, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  emptyText: { color: COLORS.textLight, marginTop: 8, textAlign: "center" },
  createLink: { color: COLORS.primary, fontWeight: "700", fontSize: 12, marginTop: 10 },
  groupCard: { minHeight: 74, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, flexDirection: "row", alignItems: "center", padding: 12, marginBottom: 10 },
  groupIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.surface, alignItems: "center", justifyItems: "center", justifyContent: "center", marginRight: 12 },
  groupName: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
  groupMeta: { color: COLORS.textLight, fontSize: 11, marginTop: 4 },
};
