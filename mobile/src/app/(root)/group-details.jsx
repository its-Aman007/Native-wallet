import { useAuth, useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { COLORS } from "../../../constants/colors";
import { apiRequest } from "../../../services/api";

function calculateSettlements(rows) {
  const debtors = rows
    .map((row) => ({ userId: row.user_id, cents: Math.max(0, -Math.round(Number(row.balance) * 100)) }))
    .filter((item) => item.cents > 0);
  const creditors = rows
    .map((row) => ({ userId: row.user_id, cents: Math.max(0, Math.round(Number(row.balance) * 100)) }))
    .filter((item) => item.cents > 0);
  const transfers = [];
  let debtorIndex = 0;
  let creditorIndex = 0;
  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const cents = Math.min(debtors[debtorIndex].cents, creditors[creditorIndex].cents);
    transfers.push({
      fromUserId: debtors[debtorIndex].userId,
      toUserId: creditors[creditorIndex].userId,
      amount: cents / 100,
    });
    debtors[debtorIndex].cents -= cents;
    creditors[creditorIndex].cents -= cents;
    if (debtors[debtorIndex].cents === 0) debtorIndex += 1;
    if (creditors[creditorIndex].cents === 0) creditorIndex += 1;
  }
  return transfers;
}

function getMemberId(member) {
  return typeof member === "string" ? member : member?.user_id;
}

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

  const mySettlements = calculateSettlements(balances).filter((transfer) => transfer.fromUserId === user?.id);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.primary} />}>
      <TouchableOpacity style={styles.back} onPress={() => router.back()}><Ionicons name="arrow-back" size={22} color={COLORS.text} /></TouchableOpacity>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{group?.name || "Split group"}</Text>
          <Text style={styles.subtitle}>Invite code: {group?.invite_code || "-"}</Text>
        </View>
        <TouchableOpacity
          style={styles.secondaryAction}
          accessibilityLabel="Add people to group"
          onPress={() => router.push({
            pathname: "/(root)/invite-members",
            params: { groupId, groupName: group?.name || "", inviteCode: group?.invite_code || "" },
          })}
        >
          <Ionicons name="person-add-outline" size={19} color={COLORS.primary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.add} onPress={() => router.push({
          pathname: "/(root)/add-expense",
          params: {
            groupId,
            memberIds: JSON.stringify(
              [...new Set(members.map(getMemberId).filter((memberId) => typeof memberId === "string" && memberId))]
            ),
          },
        })}>
          <Ionicons name="add" size={22} color={COLORS.white} />
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Balances</Text>
      <View style={styles.card}>
        {balances.map((item) => (
          <View key={item.user_id} style={styles.balanceRow}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{item.user_id === user?.id ? "You" : (members.find((member) => getMemberId(member) === item.user_id)?.display_name || item.user_id.slice(-2)).slice(0, 2).toUpperCase()}</Text></View>
            <Text style={styles.memberName}>{item.user_id === user?.id ? "You" : members.find((member) => getMemberId(member) === item.user_id)?.display_name || "Group member"}</Text>
            <Text style={[styles.balance, Number(item.balance) > 0 ? { color: COLORS.income } : Number(item.balance) < 0 ? { color: COLORS.expense } : null]}>
              {Number(item.balance) > 0 ? "+" : ""}{Number(item.balance).toFixed(2)}
            </Text>
            {Number(item.balance) < 0 && item.user_id === user?.id && (
              <Text style={styles.oweHint}>You owe this group</Text>
            )}
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>You owe</Text>
      {mySettlements.length === 0 ? (
        <View style={styles.empty}><Text style={styles.emptyText}>You have no outstanding group balance.</Text></View>
      ) : mySettlements.map((transfer) => {
        const recipient = members.find((member) => getMemberId(member) === transfer.toUserId);
        const recipientName = recipient?.display_name || "Group member";
        return (
          <View key={`${transfer.fromUserId}-${transfer.toUserId}`} style={styles.settlementCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.expenseTitle}>{recipientName}</Text>
              <Text style={styles.expenseMeta}>Pay directly to their UPI account</Text>
            </View>
            <Text style={styles.expenseAmount}>₹{transfer.amount.toFixed(2)}</Text>
            <TouchableOpacity
              style={[styles.payButton, !recipient?.upi_id && styles.payButtonDisabled]}
              disabled={!recipient?.upi_id}
              onPress={() => router.push({
                pathname: "/(root)/send-money",
                params: {
                  upiId: recipient.upi_id,
                  name: recipientName,
                  amount: transfer.amount.toFixed(2),
                  payeeUserId: recipient.user_id,
                  description: `Settle ${group?.name || "split bill"}`,
                },
              })}
            >
              <Text style={styles.payButtonText}>{recipient?.upi_id ? "Pay" : "No UPI"}</Text>
            </TouchableOpacity>
          </View>
        );
      })}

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
  add: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginLeft: 8 },
  secondaryAction: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center", marginLeft: 8 },
  sectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: "700", marginBottom: 10 },
  card: { backgroundColor: COLORS.card, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, marginBottom: 22 },
  balanceRow: { minHeight: 58, flexDirection: "row", alignItems: "center" },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", marginRight: 10 },
  avatarText: { color: COLORS.text, fontSize: 11, fontWeight: "700" },
  memberName: { flex: 1, color: COLORS.text, fontSize: 12, fontWeight: "600" },
  balance: { flex: 1, textAlign: "right", color: COLORS.textLight, fontWeight: "700" },
  oweHint: { color: COLORS.textLight, fontSize: 10, position: "absolute", right: 0, bottom: 3 },
  empty: { height: 90, borderRadius: 16, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  emptyText: { color: COLORS.textLight },
  expenseCard: { minHeight: 68, borderRadius: 16, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, flexDirection: "row", alignItems: "center", padding: 12, marginBottom: 9 },
  expenseIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", marginRight: 10 },
  expenseTitle: { color: COLORS.text, fontWeight: "700" },
  expenseMeta: { color: COLORS.textLight, fontSize: 11, marginTop: 3 },
  expenseAmount: { color: COLORS.text, fontWeight: "700" },
  settlementCard: { minHeight: 68, borderRadius: 16, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, flexDirection: "row", alignItems: "center", padding: 12, marginBottom: 9, gap: 8 },
  payButton: { minWidth: 54, height: 36, borderRadius: 10, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  payButtonDisabled: { backgroundColor: COLORS.textLight },
  payButtonText: { color: COLORS.white, fontWeight: "700", fontSize: 11 },
};
