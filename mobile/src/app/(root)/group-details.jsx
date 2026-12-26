import { useAuth, useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { COLORS } from "../../../constants/colors";
import { apiRequest } from "../../../services/api";

export default function GroupDetailsScreen() {
  const { groupId } = useLocalSearchParams();
  const { getToken } = useAuth();
  const { user } = useUser();
  const [group, setGroup] = useState(null);
  const [members, setMembers] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [balances, setBalances] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [detail, balanceData] = await Promise.all([
        apiRequest(getToken, `/split/groups/${groupId}`),
        apiRequest(getToken, `/split/groups/${groupId}/balances`),
      ]);
      setGroup(detail.group);
      setMembers(detail.members || []);
      setExpenses(detail.expenses || []);
      setBalances(balanceData.balances || []);
    } catch (error) {
      Alert.alert("Could not load group", error.message);
    }
  }, [getToken, groupId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function refresh() { setRefreshing(true); await load(); setRefreshing(false); }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.primary} />}>
      <TouchableOpacity style={styles.back} onPress={() => router.back()}><Ionicons name="arrow-back" size={22} color={COLORS.text} /></TouchableOpacity>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{group?.name || "Split group"}</Text>
          <Text style={styles.subtitle}>Invite code: {group?.invite_code || "-"}</Text>
        </View>
        <TouchableOpacity style={styles.add} onPress={() => router.push({ pathname: "/(root)/add-expense", params: { groupId, memberIds: JSON.stringify(members) } })}>
          <Ionicons name="add" size={22} color={COLORS.white} />
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Balances</Text>
      <View style={styles.card}>
        {balances.map((item) => (
          <View key={item.user_id} style={styles.balanceRow}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{item.user_id === user?.id ? "You" : item.user_id.slice(-2).toUpperCase()}</Text></View>
            <Text style={[styles.balance, Number(item.balance) > 0 ? { color: COLORS.income } : Number(item.balance) < 0 ? { color: COLORS.expense } : null]}>
              {Number(item.balance) > 0 ? "+" : ""}{Number(item.balance).toFixed(2)}
            </Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Expenses</Text>
      {expenses.length === 0 ? (
        <View style={styles.empty}><Text style={styles.emptyText}>No expenses yet.</Text></View>
      ) : expenses.map((expense) => (
        <View key={expense.id} style={styles.expenseCard}>
          <View style={styles.expenseIcon}><Ionicons name="receipt-outline" size={19} color={COLORS.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.expenseTitle}>{expense.title}</Text>
            <Text style={styles.expenseMeta}>{expense.split_type} split</Text>
          </View>
          <Text style={styles.expenseAmount}>₹{Number(expense.total_amount).toFixed(2)}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 18, paddingBottom: 30 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.card, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 20 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: "700" },
  subtitle: { color: COLORS.textLight, marginTop: 4 },
  add: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  sectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: "700", marginBottom: 10 },
  card: { backgroundColor: COLORS.card, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, marginBottom: 22 },
  balanceRow: { height: 58, flexDirection: "row", alignItems: "center" },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", marginRight: 10 },
  avatarText: { color: COLORS.text, fontSize: 11, fontWeight: "700" },
  balance: { flex: 1, textAlign: "right", color: COLORS.textLight, fontWeight: "700" },
  empty: { height: 90, borderRadius: 16, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  emptyText: { color: COLORS.textLight },
  expenseCard: { minHeight: 68, borderRadius: 16, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, flexDirection: "row", alignItems: "center", padding: 12, marginBottom: 9 },
  expenseIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", marginRight: 10 },
  expenseTitle: { color: COLORS.text, fontWeight: "700" },
  expenseMeta: { color: COLORS.textLight, fontSize: 11, marginTop: 3 },
  expenseAmount: { color: COLORS.text, fontWeight: "700" },
};
