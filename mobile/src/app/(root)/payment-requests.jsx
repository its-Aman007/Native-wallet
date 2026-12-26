import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { COLORS } from "../../../constants/colors";
import { apiRequest } from "../../../services/api";

export default function PaymentRequestsScreen() {
  const { getToken } = useAuth();
  const [requests, setRequests] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest(getToken, "/payments/requests");
      setRequests(data.requests || []);
    } catch (error) {
      console.error(error);
    }
  }, [getToken]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function refresh() { setRefreshing(true); await load(); setRefreshing(false); }

  function pay(request) {
    router.push({
      pathname: "/(root)/send-money",
      params: {
        upiId: request.upi_id,
        amount: String(request.amount),
        description: request.description || "Payment request",
        payeeUserId: request.from_user,
        paymentRequestId: request.id,
      },
    });
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.primary} />}>
      <TouchableOpacity style={styles.back} onPress={() => router.back()}><Ionicons name="arrow-back" size={22} color={COLORS.text} /></TouchableOpacity>
      <Text style={styles.title}>Payment requests</Text>
      <Text style={styles.subtitle}>Money requested from you</Text>
      {requests.length === 0 ? (
        <View style={styles.empty}><Ionicons name="cash-outline" size={32} color={COLORS.textLight} /><Text style={styles.emptyText}>No payment requests.</Text></View>
      ) : requests.map((request) => (
        <View key={request.id} style={styles.card}>
          <View style={{ flex: 1 }}>
            <Text style={styles.description}>{request.description || "Payment request"}</Text>
            <Text style={styles.status}>{request.status}</Text>
          </View>
          <Text style={styles.amount}>₹{Number(request.amount).toFixed(2)}</Text>
          {request.status === "pending" && (
            <TouchableOpacity style={styles.pay} onPress={() => pay(request)}><Text style={styles.payText}>Pay</Text></TouchableOpacity>
          )}
        </View>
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
  empty: { height: 150, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, alignItems: "center", justifyContent: "center" },
  emptyText: { color: COLORS.textLight, marginTop: 8 },
  card: { minHeight: 74, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, flexDirection: "row", alignItems: "center", padding: 12, marginBottom: 10 },
  description: { color: COLORS.text, fontWeight: "700" },
  status: { color: COLORS.textLight, fontSize: 11, marginTop: 4, textTransform: "capitalize" },
  amount: { color: COLORS.text, fontWeight: "700", marginRight: 10 },
  pay: { height: 38, borderRadius: 10, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  payText: { color: COLORS.white, fontWeight: "700", fontSize: 12 },
};
