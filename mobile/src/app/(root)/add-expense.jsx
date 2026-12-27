import { useAuth, useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { COLORS } from "../../../constants/colors";
import { apiRequest } from "../../../services/api";

function parseMemberIds(value) {
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.map((member) =>
      typeof member === "string" ? member : member?.user_id
    ).filter((memberId) => typeof memberId === "string" && memberId.trim()))];
  } catch {
    return [];
  }
}

export default function AddExpenseScreen() {
  const { getToken } = useAuth();
  const { user } = useUser();
  const params = useLocalSearchParams();
  const memberIdsProvided = params.memberIds !== undefined;
  const memberIdsParam = Array.isArray(params.memberIds) ? params.memberIds[0] : params.memberIds;
  const parsedMemberIds = parseMemberIds(memberIdsParam);
  const members = memberIdsProvided ? parsedMemberIds : (user?.id ? [user.id] : []);
  const [title, setTitle] = useState("");
  const [total, setTotal] = useState("");
  const [splitType, setSplitType] = useState("equal");
  const [amounts, setAmounts] = useState({});
  const [loading, setLoading] = useState(false);

  function calculateEqual() {
    const cents = Math.round(Number(total) * 100);
    if (!Number.isFinite(cents) || cents <= 0 || members.length === 0) return [];
    const base = Math.floor(cents / members.length);
    const remainder = cents - base * members.length;
    return members.map((memberId, index) => ({
      userId: memberId,
      amount: ((base + (index < remainder ? 1 : 0)) / 100).toFixed(2),
    }));
  }

  async function save() {
    const amount = Number(total);
    if (!params.groupId || members.length === 0) {
      return Alert.alert("Group members unavailable", "Go back to the group and reload its member list before adding an expense.");
    }
    if (!title.trim() || !Number.isFinite(amount) || amount <= 0) {
      return Alert.alert("Invalid expense", "Enter a title and valid amount.");
    }
    const splits = splitType === "equal"
      ? calculateEqual()
      : members.map((memberId) => ({ userId: memberId, amount: Number(amounts[memberId] || 0) }));
    const splitTotal = splits.reduce((sum, item) => sum + Number(item.amount), 0);
    if (splits.length === 0 || Math.round(splitTotal * 100) !== Math.round(amount * 100)) {
      return Alert.alert("Invalid split", "Member contributions must equal the total.");
    }
    setLoading(true);
    try {
      await apiRequest(getToken, `/split/groups/${params.groupId}/expenses`, {
        method: "POST",
        body: JSON.stringify({ title: title.trim(), totalAmount: amount, splitType, splits }),
      });
      Alert.alert("Expense added", "The balances have been updated.");
      router.back();
    } catch (error) {
      Alert.alert("Could not add expense", error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <TouchableOpacity style={styles.back} onPress={() => router.back()}><Ionicons name="arrow-back" size={22} color={COLORS.text} /></TouchableOpacity>
      <Text style={styles.title}>Add expense</Text>
      <Text style={styles.label}>Title</Text>
      <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Dinner, taxi, groceries..." placeholderTextColor={COLORS.textLight} />
      <Text style={styles.label}>Total amount</Text>
      <TextInput style={styles.input} value={total} onChangeText={setTotal} placeholder="0.00" keyboardType="decimal-pad" placeholderTextColor={COLORS.textLight} />
      <View style={styles.row}>
        <TouchableOpacity style={[styles.option, splitType === "equal" && styles.selected]} onPress={() => setSplitType("equal")}><Text style={[styles.optionText, splitType === "equal" && styles.optionTextSelected]}>Equal</Text></TouchableOpacity>
        <TouchableOpacity style={[styles.option, splitType === "custom" && styles.selected]} onPress={() => setSplitType("custom")}><Text style={[styles.optionText, splitType === "custom" && styles.optionTextSelected]}>Custom</Text></TouchableOpacity>
      </View>
      {splitType === "equal" ? (
        <Text style={styles.info}>The bill will be divided equally between {members.length} members.</Text>
      ) : members.map((memberId) => (
        <View key={memberId}>
          <Text style={styles.label}>{memberId === user?.id ? "You" : `Member ${String(memberId).slice(-6)}`}</Text>
          <TextInput style={styles.input} value={String(amounts[memberId] || "")} onChangeText={(value) => setAmounts((previous) => ({ ...previous, [memberId]: value }))} placeholder="0.00" keyboardType="decimal-pad" placeholderTextColor={COLORS.textLight} />
        </View>
      ))}
      <TouchableOpacity style={styles.button} onPress={save} disabled={loading}><Text style={styles.buttonText}>{loading ? "Saving..." : "Save expense"}</Text></TouchableOpacity>
    </ScrollView>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 18, paddingBottom: 30 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.card, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: "700", marginBottom: 18 },
  label: { color: COLORS.textLight, fontSize: 12, marginBottom: 7, marginTop: 8 },
  input: { height: 50, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, color: COLORS.text, paddingHorizontal: 13, backgroundColor: COLORS.card },
  row: { flexDirection: "row", gap: 10, marginTop: 18 },
  option: { flex: 1, height: 46, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.card },
  selected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  optionText: { color: COLORS.textLight, fontWeight: "700" },
  optionTextSelected: { color: COLORS.white },
  info: { color: COLORS.textLight, marginTop: 16, lineHeight: 20 },
  button: { height: 52, borderRadius: 14, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginTop: 20 },
  buttonText: { color: COLORS.white, fontWeight: "700" },
};
