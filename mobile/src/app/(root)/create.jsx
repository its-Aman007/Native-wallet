import { useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { API_URL } from "../../../constants/api";
import { COLORS } from "../../../constants/colors";

const CATEGORIES = [
  { name: "Food", icon: "restaurant", color: "#F5A623" },
  { name: "Transport", icon: "car", color: "#4385F5" },
  { name: "Shopping", icon: "bag", color: "#B85CF6" },
  { name: "Bills", icon: "receipt", color: "#22C58B" },
  { name: "Entertainment", icon: "game-controller", color: "#E85DAA" },
  { name: "Health", icon: "heart", color: "#31C5A3" },
  { name: "Home", icon: "home", color: "#F08A24" },
  { name: "Education", icon: "book", color: "#21BCD1" },
];

const PAYMENT_METHODS = [
  { name: "Cash", icon: "cash-outline" },
  { name: "Card", icon: "card-outline" },
  { name: "Bank", icon: "business-outline" },
];

function getLocalDateValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function CreateTransactionForm({ initialType }) {
  const router = useRouter();
  const { user } = useUser();
  const isInitialExpense = initialType !== "income";
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(isInitialExpense ? CATEGORIES[0].name : "Income");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [isExpense, setIsExpense] = useState(isInitialExpense);
  const [isLoading, setIsLoading] = useState(false);

  const today = new Date();
  const dateValue = getLocalDateValue(today);
  const dateLabel = today.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const handleTypeChange = (nextIsExpense) => {
    setIsExpense(nextIsExpense);
    setCategory(nextIsExpense ? CATEGORIES[0].name : "Income");
  };

  const handleCreate = async () => {
    const parsedAmount = Number(amount.trim());
    if (!amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      Alert.alert("Invalid amount", "Enter an amount greater than zero.");
      return;
    }
    if (!user?.id) {
      Alert.alert("Sign in required", "Please sign in again before saving a transaction.");
      return;
    }

    setIsLoading(true);
    try {
      const signedAmount = isExpense ? -parsedAmount : parsedAmount;
      const transactionTitle = description.trim() || (isExpense ? category : "Income");
      const response = await fetch(`${API_URL}/transactions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          user_id: user.id,
          title: transactionTitle,
          amount: signedAmount,
          category,
          note: description.trim() || null,
          payment_method: paymentMethod,
          created_at: dateValue,
        }),
      });

      const responseText = await response.text();
      let responseData = {};
      if (responseText) {
        try {
          responseData = JSON.parse(responseText);
        } catch {
          responseData = {};
        }
      }
      if (!response.ok) {
        throw new Error(
          responseData.error ||
            responseData.message ||
            `The server couldn't save this transaction (HTTP ${response.status}).`
        );
      }

      Alert.alert("Saved", `${isExpense ? "Expense" : "Income"} added successfully.`);
      router.back();
    } catch (error) {
      console.error("Error creating transaction:", error);
      Alert.alert(
        "Couldn't save transaction",
        error instanceof Error ? error.message : "Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Go back" onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={23} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Add Transaction</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.typeSelector}>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.typeButton, isExpense && styles.typeButtonActive]}
            onPress={() => handleTypeChange(true)}
          >
            <Text style={[styles.typeText, isExpense && styles.typeTextActive]}>Expense</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.typeButton, !isExpense && styles.typeButtonActive]}
            onPress={() => handleTypeChange(false)}
          >
            <Text style={[styles.typeText, !isExpense && styles.typeTextActive]}>Income</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.amountCard}>
          <Text style={styles.fieldLabel}>Amount</Text>
          <View style={styles.amountRow}>
            <Text style={styles.currencySymbol}>$</Text>
            <TextInput
              accessibilityLabel="Transaction amount"
              style={styles.amountInput}
              placeholder="0.00"
              placeholderTextColor={COLORS.muted}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
            />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Category</Text>
        <View style={styles.categoryGrid}>
          {CATEGORIES.map((item) => {
            const selected = category === item.name;
            return (
              <TouchableOpacity
                key={item.name}
                accessibilityRole="button"
                style={[styles.categoryButton, selected && styles.categoryButtonSelected]}
                onPress={() => setCategory(item.name)}
              >
                <View style={[styles.categoryIcon, { backgroundColor: `${item.color}22` }]}>
                  <Ionicons name={item.icon} size={19} color={item.color} />
                </View>
                <Text style={[styles.categoryText, selected && styles.categoryTextSelected]}>
                  {item.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>Description</Text>
        <TextInput
          accessibilityLabel="Transaction description"
          style={styles.descriptionInput}
          placeholder="Add a note..."
          placeholderTextColor={COLORS.muted}
          value={description}
          onChangeText={setDescription}
          maxLength={120}
        />

        <Text style={styles.sectionTitle}>Date</Text>
        <View style={styles.detailRow}>
          <Ionicons name="calendar-outline" size={18} color={COLORS.textLight} />
          <Text style={styles.detailText}>Today, {dateLabel}</Text>
        </View>

        <Text style={styles.sectionTitle}>Payment Method</Text>
        <View style={styles.paymentRow}>
          {PAYMENT_METHODS.map((method) => {
            const selected = paymentMethod === method.name;
            return (
              <TouchableOpacity
                key={method.name}
                accessibilityRole="button"
                style={[styles.paymentButton, selected && styles.paymentButtonSelected]}
                onPress={() => setPaymentMethod(method.name)}
              >
                <Ionicons
                  name={method.icon}
                  size={17}
                  color={selected ? COLORS.white : COLORS.textLight}
                />
                <Text style={[styles.paymentText, selected && styles.paymentTextSelected]}>
                  {method.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
          onPress={handleCreate}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.submitText}>Add Transaction</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function CreateScreen() {
  const { type } = useLocalSearchParams();
  const initialType = Array.isArray(type) ? type[0] : type;
  return <CreateTransactionForm key={initialType || "expense"} initialType={initialType} />;
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
  headerSpacer: { width: 23 },
  scrollView: { flex: 1 },
  content: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 16 },
  typeSelector: {
    flexDirection: "row",
    padding: 4,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    marginBottom: 14,
  },
  typeButton: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 9 },
  typeButtonActive: { backgroundColor: COLORS.primary },
  typeText: { color: COLORS.textLight, fontSize: 12, fontWeight: "600" },
  typeTextActive: { color: COLORS.white },
  amountCard: {
    height: 88,
    justifyContent: "center",
    paddingHorizontal: 16,
    backgroundColor: COLORS.card,
    borderRadius: 13,
    marginBottom: 14,
  },
  fieldLabel: { color: COLORS.textLight, fontSize: 11, marginBottom: 2 },
  amountRow: { flexDirection: "row", alignItems: "center" },
  currencySymbol: { color: COLORS.text, fontSize: 30, fontWeight: "700", marginRight: 4 },
  amountInput: { flex: 1, color: COLORS.text, fontSize: 30, fontWeight: "700", padding: 0 },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 7,
    marginTop: 1,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 13,
  },
  categoryButton: {
    width: "23.5%",
    minHeight: 69,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.card,
    marginBottom: 7,
  },
  categoryButtonSelected: { borderColor: "#4385F5" },
  categoryIcon: {
    height: 34,
    width: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  categoryText: { color: COLORS.textLight, fontSize: 9, fontWeight: "500" },
  categoryTextSelected: { color: COLORS.text },
  descriptionInput: {
    color: COLORS.text,
    backgroundColor: COLORS.card,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 12,
    marginBottom: 13,
  },
  detailRow: {
    height: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: COLORS.card,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 13,
  },
  detailText: { color: COLORS.text, fontSize: 12 },
  paymentRow: { flexDirection: "row", gap: 7 },
  paymentButton: {
    flex: 1,
    height: 39,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    borderRadius: 10,
    backgroundColor: COLORS.card,
  },
  paymentButtonSelected: { backgroundColor: COLORS.primary },
  paymentText: { color: COLORS.textLight, fontSize: 11, fontWeight: "600" },
  paymentTextSelected: { color: COLORS.white },
  footer: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 12 },
  submitButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 46,
  },
  submitButtonDisabled: { opacity: 0.7 },
  submitText: { color: COLORS.white, fontSize: 13, fontWeight: "700" },
};
