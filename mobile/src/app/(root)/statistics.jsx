import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { useUser } from "@clerk/expo";
import { ScrollView, Text, View } from "react-native";
import { useTransactions } from "../../../hooks/useTransactions";
import { COLORS } from "../../../constants/colors";

const PERIODS = ["Week", "Month", "Year"];
const CATEGORY_COLORS = ["#4385F5", "#B85CF6", "#E85DAA", "#22C58B", "#F5A623", "#31C5A3"];

function getBuckets(period) {
  const now = new Date();
  if (period === "Year") {
    return Array.from({ length: 12 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - 11 + index, 1);
      return {
        start: date,
        end: new Date(date.getFullYear(), date.getMonth() + 1, 1),
        label: date.toLocaleDateString("en-US", { month: "short" }),
      };
    });
  }
  if (period === "Month") {
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return Array.from({ length: Math.ceil(daysInMonth / 7) }, (_, index) => {
      const start = new Date(now.getFullYear(), now.getMonth(), index * 7 + 1);
      const end = new Date(
        now.getFullYear(),
        now.getMonth(),
        Math.min(index * 7 + 8, daysInMonth + 1)
      );
      return { start, end, label: `W${index + 1}` };
    });
  }
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    date.setDate(now.getDate() - 6 + index);
    const end = new Date(date);
    end.setDate(date.getDate() + 1);
    return {
      start: date,
      end,
      label: date.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 1),
    };
  });
}

export default function StatisticsScreen() {
  const { user } = useUser();
  const { transactions, loadData } = useTransactions(user?.id);
  const [period, setPeriod] = useState("Week");

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const { buckets, total, categories } = useMemo(() => {
    const chartBuckets = getBuckets(period).map((bucket) => ({ ...bucket, amount: 0 }));
    const categoryTotals = new Map();
    let spendingTotal = 0;
    transactions.forEach((transaction) => {
      const amount = Number(transaction.amount);
      const date = new Date(transaction.created_at);
      if (amount >= 0 || Number.isNaN(date.getTime())) return;
      const bucket = chartBuckets.find((item) => date >= item.start && date < item.end);
      if (bucket) {
        bucket.amount += Math.abs(amount);
        spendingTotal += Math.abs(amount);
        categoryTotals.set(
          transaction.category,
          (categoryTotals.get(transaction.category) || 0) + Math.abs(amount)
        );
      }
    });
    const categoryRows = Array.from(categoryTotals, ([name, amount]) => ({ name, amount })).sort(
      (a, b) => b.amount - a.amount
    );
    return { buckets: chartBuckets, total: spendingTotal, categories: categoryRows };
  }, [period, transactions]);

  const maxAmount = Math.max(...buckets.map((bucket) => bucket.amount), 1);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Statistics</Text>
      <Text style={styles.subtitle}>Understand your spending habits</Text>

      <View style={styles.periodRow}>
        {PERIODS.map((item) => (
          <Text
            key={item}
            onPress={() => setPeriod(item)}
            style={[styles.period, period === item && styles.periodActive]}
          >
            {item}
          </Text>
        ))}
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardLabel}>Total spending</Text>
            <Text style={styles.total}>${total.toFixed(2)}</Text>
          </View>
          <View style={styles.trendBadge}>
            <Ionicons name="trending-down" size={15} color={COLORS.income} />
            <Text style={styles.trendText}>Tracking</Text>
          </View>
        </View>
        <Text style={styles.chartTitle}>Spending trends</Text>
        <View style={styles.chart}>
          {buckets.map((bucket, index) => (
            <View key={`${bucket.label}-${index}`} style={styles.barGroup}>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: `${Math.max((bucket.amount / maxAmount) * 100, bucket.amount ? 8 : 2)}%`,
                      backgroundColor: index === buckets.length - 1 ? COLORS.primary : "#3767B7",
                    },
                  ]}
                />
              </View>
              <Text style={styles.barLabel}>{bucket.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Category breakdown</Text>
        <Text style={styles.sectionCaption}>{categories.length} categories</Text>
      </View>
      <View style={styles.card}>
        {categories.length === 0 ? (
          <Text style={styles.emptyText}>No expenses recorded for this period.</Text>
        ) : (
          categories.map((item, index) => {
            const percent = total ? (item.amount / total) * 100 : 0;
            const color = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
            return (
              <View key={item.name} style={styles.categoryRow}>
                <View style={[styles.categoryIcon, { backgroundColor: `${color}22` }]}>
                  <Ionicons name="pricetag-outline" size={16} color={color} />
                </View>
                <View style={styles.categoryDetail}>
                  <View style={styles.categoryLabelRow}>
                    <Text style={styles.categoryName}>{item.name}</Text>
                    <Text style={styles.categoryAmount}>${item.amount.toFixed(2)}</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${percent}%`, backgroundColor: color },
                      ]}
                    />
                  </View>
                  <Text style={styles.percent}>{Math.round(percent)}% of spending</Text>
                </View>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 18, paddingTop: 20, paddingBottom: 28 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: "700" },
  subtitle: { color: COLORS.textLight, fontSize: 13, marginTop: 5, marginBottom: 20 },
  periodRow: {
    flexDirection: "row",
    padding: 4,
    gap: 7,
    backgroundColor: COLORS.card,
    borderRadius: 13,
    marginBottom: 18,
  },
  period: {
    flex: 1,
    textAlign: "center",
    overflow: "hidden",
    color: COLORS.textLight,
    fontSize: 12,
    fontWeight: "600",
    paddingVertical: 10,
    borderRadius: 10,
  },
  periodActive: { backgroundColor: COLORS.primary, color: COLORS.white },
  card: {
    padding: 16,
    backgroundColor: COLORS.card,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 18,
    marginBottom: 22,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardLabel: { color: COLORS.textLight, fontSize: 12 },
  total: { color: COLORS.text, fontSize: 28, fontWeight: "700", marginTop: 5 },
  trendBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#163026",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 14,
  },
  trendText: { color: COLORS.income, fontSize: 10, fontWeight: "600" },
  chartTitle: { color: COLORS.text, fontSize: 14, fontWeight: "600", marginTop: 26 },
  chart: { height: 165, flexDirection: "row", alignItems: "flex-end", gap: 7, marginTop: 13 },
  barGroup: { flex: 1, height: "100%", alignItems: "center", justifyContent: "flex-end" },
  barTrack: { height: "83%", width: "100%", justifyContent: "flex-end" },
  bar: { width: "100%", minHeight: 3, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  barLabel: { color: COLORS.textLight, fontSize: 10, marginTop: 7 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: "700" },
  sectionCaption: { color: COLORS.textLight, fontSize: 11 },
  categoryRow: { flexDirection: "row", alignItems: "center", marginVertical: 9 },
  categoryIcon: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center", marginRight: 11 },
  categoryDetail: { flex: 1 },
  categoryLabelRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  categoryName: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  categoryAmount: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  progressTrack: { height: 4, backgroundColor: COLORS.surface, borderRadius: 4 },
  progressFill: { height: 4, borderRadius: 4 },
  percent: { color: COLORS.textLight, fontSize: 10, marginTop: 5 },
  emptyText: { color: COLORS.textLight, textAlign: "center", paddingVertical: 16, fontSize: 13 },
};
