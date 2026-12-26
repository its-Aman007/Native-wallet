import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { COLORS } from "../../../constants/colors";
import { apiRequest } from "../../../services/api";

export default function SplitBillsScreen() {
  const { getToken } = useAuth();
  const [groups, setGroups] = useState([]);
  const [joinCode, setJoinCode] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest(getToken, "/split/groups");
      setGroups(data.groups || []);
    } catch (error) {
      Alert.alert("Could not load groups", error.message);
    }
  }, [getToken]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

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
        <TouchableOpacity style={styles.add} onPress={() => router.push("/(root)/create-group")}>
          <Ionicons name="add" size={22} color={COLORS.white} />
        </TouchableOpacity>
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
        <View style={styles.empty}><Ionicons name="people-outline" size={32} color={COLORS.textLight} /><Text style={styles.emptyText}>Create a group to start splitting expenses.</Text></View>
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
  joinCard: { backgroundColor: COLORS.card, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, padding: 14, marginBottom: 22 },
  joinTitle: { color: COLORS.text, fontSize: 13, fontWeight: "700", marginBottom: 10 },
  joinRow: { flexDirection: "row", gap: 8 },
  joinInput: { flex: 1, height: 46, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, color: COLORS.text, backgroundColor: COLORS.surface, paddingHorizontal: 12 },
  joinButton: { width: 68, height: 46, borderRadius: 12, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  joinButtonText: { color: COLORS.white, fontWeight: "700" },
  sectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: "700", marginBottom: 12 },
  empty: { height: 150, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, alignItems: "center", justifyContent: "center" },
  emptyText: { color: COLORS.textLight, marginTop: 8 },
  groupCard: { minHeight: 74, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, flexDirection: "row", alignItems: "center", padding: 12, marginBottom: 10 },
  groupIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.surface, alignItems: "center", justifyItems: "center", justifyContent: "center", marginRight: 12 },
  groupName: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
  groupMeta: { color: COLORS.textLight, fontSize: 11, marginTop: 4 },
};
