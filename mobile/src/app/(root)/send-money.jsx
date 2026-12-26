import { useAuth, useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Linking, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { COLORS } from "../../../constants/colors";
import { apiRequest } from "../../../services/api";
import { buildUpiUri } from "../../../utils/upi";

export default function SendMoneyScreen() {
  const params = useLocalSearchParams();
  const { getToken } = useAuth();
  const { user } = useUser();
  const [upiId, setUpiId] = useState(String(params.upiId || ""));
  const [name, setName] = useState(String(params.name || ""));
  const [amount, setAmount] = useState(String(params.amount || ""));
  const [description, setDescription] = useState(String(params.description || "Native Wallet payment"));
  const [loading, setLoading] = useState(false);

  async function payNow() {
    const numericAmount = Number(amount);
    if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/i.test(upiId) || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      Alert.alert("Invalid payment", "Enter a valid UPI ID and amount.");
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest(getToken, "/payments/attempts", {
        method: "POST",
        body: JSON.stringify({
          payeeUpiId: upiId,
          payeeUserId: params.payeeUserId || null,
          paymentRequestId: params.paymentRequestId || null,
          amount: numericAmount,
          description,
        }),
      });
      const uri = buildUpiUri({ upiId, name: name || user?.fullName || "Recipient", amount: numericAmount, description });
      await Linking.openURL(uri);
      Alert.alert(
        "Payment initiated",
        "Complete the payment in your UPI app. Native Wallet cannot confirm bank settlement from an app callback.",
        [{ text: "Report paid", onPress: () => reportStatus(data.attempt.id) }, { text: "OK" }]
      );
    } catch (error) {
      Alert.alert("Payment could not start", error.message);
    } finally {
      setLoading(false);
    }
  }

  async function reportStatus(id) {
    try {
      await apiRequest(getToken, `/payments/attempts/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "reported_paid" }),
      });
      Alert.alert("Status saved", "This payment is marked as reported paid, not bank-verified.");
    } catch (error) {
      Alert.alert("Update failed", error.message);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <TouchableOpacity style={styles.back} onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={22} color={COLORS.text} />
      </TouchableOpacity>
      <Text style={styles.title}>Send money</Text>
      <Text style={styles.subtitle}>Pay using an UPI ID or scanned QR</Text>
      <View style={styles.card}>
        <Text style={styles.label}>UPI ID</Text>
        <TextInput style={styles.input} value={upiId} onChangeText={setUpiId} placeholder="name@bank" autoCapitalize="none" placeholderTextColor={COLORS.textLight} />
        <Text style={styles.label}>Recipient name</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Recipient name" placeholderTextColor={COLORS.textLight} />
        <Text style={styles.label}>Amount</Text>
        <TextInput style={styles.input} value={amount} onChangeText={setAmount} placeholder="0.00" keyboardType="decimal-pad" placeholderTextColor={COLORS.textLight} />
        <Text style={styles.label}>Description</Text>
        <TextInput style={styles.input} value={description} onChangeText={setDescription} placeholder="What is this for?" placeholderTextColor={COLORS.textLight} />
        <TouchableOpacity style={[styles.button, loading && styles.disabled]} onPress={payNow} disabled={loading}>
          <Ionicons name="send" size={18} color={COLORS.white} />
          <Text style={styles.buttonText}>{loading ? "Starting..." : "Pay with UPI app"}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 18, paddingBottom: 30 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.card, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: "700" },
  subtitle: { color: COLORS.textLight, marginTop: 5, marginBottom: 18 },
  card: { backgroundColor: COLORS.card, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, padding: 16 },
  label: { color: COLORS.textLight, fontSize: 12, marginBottom: 7, marginTop: 8 },
  input: { height: 50, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, color: COLORS.text, paddingHorizontal: 13, backgroundColor: COLORS.surface },
  button: { height: 52, borderRadius: 14, backgroundColor: COLORS.primary, marginTop: 18, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  disabled: { opacity: 0.6 },
  buttonText: { color: COLORS.white, fontWeight: "700" },
};
