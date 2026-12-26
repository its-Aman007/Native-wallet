import { useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { BalanceCard } from "../../../components/BalanceCard";
import { TransactionItem } from "../../../components/TransactionItem";
import { useTransactions } from "../../../hooks/useTransactions";
import { COLORS } from "../../../constants/colors";

const PERIODS = [
  { label: "Week", days: 7 },
  { label: "Month", days: 30 },
  { label: "Year", days: 365 },
];

const CATEGORY_COLORS = ["#22C58B", "#4385F5", "#B85CF6", "#F5A623", "#F15B6C"];

function isWithinDays(dateValue, days) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return false;
  const threshold = new Date();
  threshold.setDate(threshold.getDate() - days);
  return date >= threshold;
}

export default function HomeScreen() {
  const { user } = useUser();
  const router = useRouter();
  const [period, setPeriod] = useState(PERIODS[0]);
  const [refreshing, setRefreshing] = useState(false);
  const { transactions, summary, isLoading, loadData, deleteTransaction } = useTransactions(
    user?.id
  );

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const filteredTransactions = useMemo(
    () => transactions.filter((item) => isWithinDays(item.created_at, period.days)),
    [period.days, transactions]
  );
  const categorySpending = useMemo(() => {
    const totals = new Map();
    filteredTransactions.forEach((item) => {
      const amount = Number(item.amount);
      if (amount < 0) {
        totals.set(item.category, (totals.get(item.category) || 0) + Math.abs(amount));
      }
    });
    return Array.from(totals, ([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 4);
  }, [filteredTransactions]);
  const totalSpending = categorySpending.reduce((sum, item) => sum + item.amount, 0);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const handleDelete = (id) => {
    Alert.alert("Delete transaction", "Are you sure you want to delete this transaction?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteTransaction(id) },
    ]);
  };

  return (
    <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Dashboard</Text>
            <Text style={styles.subtitle}>Welcome back, {user?.firstName || "there"}</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              accessibilityLabel="Open AI assistant"
              style={styles.iconButton}
              onPress={() => router.push("/assistant")}
            >
              <Ionicons name="sparkles" size={20} color={COLORS.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityLabel="Add transaction"
              style={styles.addButton}
              onPress={() =>
                router.push({ pathname: "/(root)/create", params: { type: "expense" } })
              }
            >
              <Ionicons name="add" size={22} color={COLORS.white} />
              <Text style={styles.addButtonText}>Add</Text>
            </TouchableOpacity>
          </View>
        </View>

        <BalanceCard summary={summary} />

        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickAction} onPress={() => router.push("/(root)/send-money")}>
            <View style={styles.quickIcon}><Ionicons name="send" size={18} color={COLORS.primary} /></View>
            <Text style={styles.quickText}>Send</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickAction} onPress={() => router.push("/(root)/scan-qr")}>
            <View style={styles.quickIcon}><Ionicons name="scan" size={18} color={COLORS.primary} /></View>
            <Text style={styles.quickText}>Scan QR</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickAction} onPress={() => router.push("/(root)/my-qr")}>
            <View style={styles.quickIcon}><Ionicons name="qr-code" size={18} color={COLORS.primary} /></View>
            <Text style={styles.quickText}>My QR</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickAction} onPress={() => router.push("/(root)/split-bills")}>
            <View style={styles.quickIcon}><Ionicons name="people" size={18} color={COLORS.primary} /></View>
            <Text style={styles.quickText}>Split</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.periodRow}>
          {PERIODS.map((item) => (
            <TouchableOpacity
              key={item.label}
              style={[styles.periodButton, period.label === item.label && styles.periodButtonActive]}
              onPress={() => setPeriod(item)}
            >
              <Text
                style={[
                  styles.periodText,
                  period.label === item.label && styles.periodTextActive,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Spending by category</Text>
          <Text style={styles.sectionTotal}>${totalSpending.toFixed(2)}</Text>
        </View>
        <View style={styles.categoryCard}>
          {categorySpending.length === 0 ? (
            <Text style={styles.emptyText}>No spending in this period yet.</Text>
          ) : (
            categorySpending.map((item, index) => {
              const color = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
              const share = totalSpending ? (item.amount / totalSpending) * 100 : 0;
              return (
                <View key={item.category} style={styles.categoryRow}>
                  <View style={[styles.categoryDot, { backgroundColor: color }]} />
                  <View style={styles.categoryDetails}>
                    <View style={styles.categoryLabels}>
                      <Text style={styles.categoryName}>{item.category}</Text>
                      <Text style={styles.categoryAmount}>${item.amount.toFixed(2)}</Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${share}%`, backgroundColor: color },
                        ]}
                      />
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent transactions</Text>
          <TouchableOpacity onPress={() => router.push("/statistics")}>
            <Text style={styles.seeAll}>See all</Text>
          </TouchableOpacity>
        </View>

        {isLoading && transactions.length === 0 ? (
          <ActivityIndicator style={styles.loader} color={COLORS.primary} />
        ) : transactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="receipt-outline" size={28} color={COLORS.textLight} />
            <Text style={styles.emptyText}>Your transactions will show up here.</Text>
            <TouchableOpacity
              onPress={() =>
                router.push({ pathname: "/(root)/create", params: { type: "expense" } })
              }
            >
              <Text style={styles.seeAll}>Add your first transaction</Text>
            </TouchableOpacity>
          </View>
        ) : (
          transactions.slice(0, 5).map((item) => (
            <TransactionItem key={item.id} item={item} onDelete={handleDelete} />
          ))
        )}
      </ScrollView>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 24 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  title: { color: COLORS.text, fontSize: 24, fontWeight: "700" },
  subtitle: { color: COLORS.textLight, fontSize: 13, marginTop: 4 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  addButtonText: { color: COLORS.white, fontSize: 14, fontWeight: "700", marginLeft: 3 },
  quickActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
    marginBottom: 22,
  },
  quickAction: { alignItems: "center", width: "23%" },
  quickIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  quickText: { color: COLORS.text, fontSize: 11, fontWeight: "600", marginTop: 7 },
  periodRow: { flexDirection: "row", gap: 8, marginBottom: 22 },
  periodButton: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
  },
  periodButtonActive: { backgroundColor: COLORS.primary },
  periodText: { color: COLORS.textLight, fontSize: 12, fontWeight: "600" },
  periodTextActive: { color: COLORS.white },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    marginTop: 2,
  },
  sectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: "700" },
  sectionTotal: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  categoryCard: {
    padding: 16,
    backgroundColor: COLORS.card,
    borderRadius: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  categoryRow: { flexDirection: "row", alignItems: "center", marginVertical: 7 },
  categoryDot: { width: 9, height: 9, borderRadius: 5, marginRight: 10 },
  categoryDetails: { flex: 1 },
  categoryLabels: { flexDirection: "row", justifyContent: "space-between", marginBottom: 7 },
  categoryName: { color: COLORS.text, fontSize: 13, fontWeight: "500" },
  categoryAmount: { color: COLORS.textLight, fontSize: 12 },
  progressTrack: { height: 5, backgroundColor: COLORS.surface, borderRadius: 4 },
  progressFill: { height: 5, borderRadius: 4 },
  seeAll: { color: COLORS.primary, fontSize: 13, fontWeight: "600" },
  emptyText: { color: COLORS.textLight, fontSize: 13, textAlign: "center", paddingVertical: 10 },
  emptyCard: {
    alignItems: "center",
    gap: 10,
    padding: 22,
    backgroundColor: COLORS.card,
    borderRadius: 16,
  },
  loader: { padding: 22 },
};
