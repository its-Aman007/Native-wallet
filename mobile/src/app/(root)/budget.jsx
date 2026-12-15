import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo } from "react";
import { useUser } from "@clerk/expo";
import { ScrollView, Text, View } from "react-native";
import { useTransactions } from "../../../hooks/useTransactions";
import { COLORS } from "../../../constants/colors";

const COLORS_BY_CATEGORY = ["#4385F5", "#B85CF6", "#E85DAA", "#22C58B", "#F5A623"];

export default function BudgetScreen() {
  const { user } = useUser();
  const { transactions, loadData } = useTransactions(user?.id);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const spending = useMemo(() => {
    const now = new Date();
    const categories = new Map();
    transactions.forEach((transaction) => {
      const date = new Date(transaction.created_at);
      const amount = Number(transaction.amount);
      if (
        amount < 0 &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear()
      ) {
        categories.set(
          transaction.category,
          (categories.get(transaction.category) || 0) + Math.abs(amount)
        );
      }
    });
    return Array.from(categories, ([name, amount]) => ({ name, amount })).sort(
      (a, b) => b.amount - a.amount
    );
  }, [transactions]);
  const total = spending.reduce((sum, item) => sum + item.amount, 0);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Budget</Text>
      <Text style={styles.subtitle}>Your spending overview for this month</Text>

      <View style={styles.balanceCard}>
        <View style={styles.balanceIcon}>
          <Ionicons name="wallet-outline" size={21} color={COLORS.white} />
        </View>
        <Text style={styles.balanceLabel}>Total spent this month</Text>
        <Text style={styles.balanceValue}>${total.toFixed(2)}</Text>
        <Text style={styles.balanceCaption}>Based on your recorded expenses</Text>
      </View>

      <Text style={styles.sectionTitle}>By category</Text>
      {spending.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="pie-chart-outline" size={28} color={COLORS.textLight} />
          <Text style={styles.emptyText}>Add expenses to see your monthly breakdown.</Text>
        </View>
      ) : (
        spending.map((item, index) => {
          const ratio = total ? item.amount / total : 0;
          const color = COLORS_BY_CATEGORY[index % COLORS_BY_CATEGORY.length];
          return (
            <View key={item.name} style={styles.categoryCard}>
              <View style={[styles.categoryIcon, { backgroundColor: `${color}22` }]}>
                <Ionicons name="pricetag-outline" size={17} color={color} />
              </View>
              <View style={styles.categoryInfo}>
                <View style={styles.categoryLabels}>
                  <Text style={styles.categoryName}>{item.name}</Text>
                  <Text style={styles.categoryAmount}>${item.amount.toFixed(2)}</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${ratio * 100}%`, backgroundColor: color },
                    ]}
                  />
                </View>
                <Text style={styles.categoryPercent}>{Math.round(ratio * 100)}% of spending</Text>
              </View>
            </View>
          );
        })
      )}
      <Text style={styles.note}>
        Monthly totals use transactions recorded in your wallet. Create a transaction to keep this
        view up to date.
      </Text>
    </ScrollView>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 18, paddingTop: 20, paddingBottom: 28 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: "700" },
  subtitle: { color: COLORS.textLight, fontSize: 13, marginTop: 5, marginBottom: 20 },
  balanceCard: { backgroundColor: COLORS.primary, padding: 20, borderRadius: 19, marginBottom: 24 },
  balanceIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "#FFFFFF24",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
  },
  balanceLabel: { color: "#DCE9FF", fontSize: 12 },
  balanceValue: { color: COLORS.white, fontSize: 30, fontWeight: "700", marginTop: 5 },
  balanceCaption: { color: "#DCE9FF", fontSize: 11, marginTop: 9 },
  sectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: "700", marginBottom: 12 },
  categoryCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    backgroundColor: COLORS.card,
    borderRadius: 15,
    marginBottom: 9,
  },
  categoryIcon: { width: 37, height: 37, borderRadius: 12, alignItems: "center", justifyContent: "center", marginRight: 12 },
  categoryInfo: { flex: 1 },
  categoryLabels: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  categoryName: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  categoryAmount: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  progressTrack: { height: 4, backgroundColor: COLORS.surface, borderRadius: 3 },
  progressFill: { height: 4, borderRadius: 3 },
  categoryPercent: { color: COLORS.textLight, fontSize: 10, marginTop: 6 },
  emptyCard: {
    alignItems: "center",
    gap: 12,
    padding: 22,
    backgroundColor: COLORS.card,
    borderRadius: 15,
  },
  emptyText: { color: COLORS.textLight, fontSize: 12, textAlign: "center" },
  note: { color: COLORS.textLight, fontSize: 11, lineHeight: 16, marginTop: 16 },
};
