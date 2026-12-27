import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { COLORS } from "../../../constants/colors";
import { apiRequest } from "../../../services/api";

export default function NotificationCenterScreen() {
  const { getToken } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unavailable, setUnavailable] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await apiRequest(getToken, "/notifications");
      setNotifications(result.notifications || []);
      setUnavailable(false);
    } catch (error) {
      if (error.status === 404) {
        setUnavailable(true);
      } else {
        Alert.alert("Could not load notifications", error.message);
      }
    }
  }, [getToken]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function openNotification(item) {
    try {
      if (!item.read_at) {
        await apiRequest(getToken, `/notifications/${item.id}/read`, { method: "PATCH" });
      }
      const groupId = item.data?.groupId;
      if (typeof groupId === "string") {
        router.replace({ pathname: "/(root)/group-details", params: { groupId } });
      }
      await load();
    } catch (error) {
      Alert.alert("Could not open notification", error.message);
    }
  }

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.primary} />}
    >
      <TouchableOpacity style={styles.back} onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={22} color={COLORS.text} />
      </TouchableOpacity>
      <Text style={styles.title}>Notifications</Text>
      <Text style={styles.subtitle}>Group invitations and split-bill updates</Text>
      {unavailable ? (
        <View style={styles.empty}>
          <Ionicons name="cloud-offline-outline" size={30} color={COLORS.textLight} />
          <Text style={styles.emptyText}>Deploy the updated backend to enable notifications.</Text>
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="notifications-off-outline" size={30} color={COLORS.textLight} />
          <Text style={styles.emptyText}>You’re all caught up.</Text>
        </View>
      ) : notifications.map((item) => (
        <TouchableOpacity
          key={item.id}
          style={[styles.card, !item.read_at && styles.unread]}
          onPress={() => openNotification(item)}
        >
          <View style={styles.icon}>
            <Ionicons name="people-outline" size={19} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.notificationTitle}>{item.title}</Text>
            <Text style={styles.body}>{item.body}</Text>
            <Text style={styles.date}>{new Date(item.created_at).toLocaleString()}</Text>
          </View>
          {!item.read_at && <View style={styles.unreadDot} />}
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 18, paddingBottom: 30 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.card, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: "700" },
  subtitle: { color: COLORS.textLight, marginTop: 5, marginBottom: 18 },
  empty: { minHeight: 150, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, alignItems: "center", justifyContent: "center" },
  emptyText: { color: COLORS.textLight, marginTop: 8 },
  card: { minHeight: 82, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, flexDirection: "row", alignItems: "center", padding: 12, marginBottom: 10 },
  unread: { borderColor: COLORS.primary },
  icon: { width: 40, height: 40, borderRadius: 13, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", marginRight: 11 },
  notificationTitle: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
  body: { color: COLORS.textLight, fontSize: 12, marginTop: 4 },
  date: { color: COLORS.textLight, fontSize: 10, marginTop: 5 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary, marginLeft: 8 },
};
