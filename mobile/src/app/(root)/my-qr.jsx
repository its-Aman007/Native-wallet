import { useAuth, useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { COLORS } from "../../../constants/colors";
import { apiRequest } from "../../../services/api";
import { buildUpiUri } from "../../../utils/upi";

export default function MyQrScreen() {
  const { getToken } = useAuth();
  const { user } = useUser();
  const [upiId, setUpiId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest(getToken, "/payments/profile");
      if (data.profile) {
        setUpiId(data.profile.upi_id);
        setDisplayName(data.profile.display_name || user?.fullName || "");
        setSaved(true);
      }
    } catch (error) {
      console.error(error);
    }
  }, [getToken, user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function saveProfile() {
    setLoading(true);
    try {
      await apiRequest(getToken, "/payments/profile", {
        method: "PUT",
        body: JSON.stringify({ upiId: upiId.trim(), displayName: displayName.trim() }),
      });
      setSaved(true);
      Alert.alert("Saved", "Your receiving UPI profile is ready.");
    } catch (error) {
      Alert.alert("Could not save", error.message);
    } finally {
      setLoading(false);
    }
  }

  const qrValue = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/i.test(upiId)
    ? buildUpiUri({ upiId, name: displayName || user?.fullName || "Native Wallet user" })
    : "upi://pay";

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <TouchableOpacity style={styles.back} onPress={() => router.back()}><Ionicons name="arrow-back" size={22} color={COLORS.text} /></TouchableOpacity>
      <Text style={styles.title}>My UPI QR</Text>
      <Text style={styles.subtitle}>Share this QR to receive payments directly</Text>
      <View style={styles.card}>
        <View style={styles.qrFrame}><QRCode value={qrValue} size={210} backgroundColor={COLORS.white} /></View>
        <Text style={styles.label}>Display name</Text>
        <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} placeholder="Your name" placeholderTextColor={COLORS.textLight} />
        <Text style={styles.label}>Receiving UPI ID</Text>
        <TextInput style={styles.input} value={upiId} onChangeText={setUpiId} placeholder="name@bank" autoCapitalize="none" placeholderTextColor={COLORS.textLight} />
        <TouchableOpacity style={styles.button} onPress={saveProfile} disabled={loading}>
          <Text style={styles.buttonText}>{loading ? "Saving..." : saved ? "Update UPI QR" : "Save UPI QR"}</Text>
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
  card: { backgroundColor: COLORS.card, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, padding: 16, alignItems: "center" },
  qrFrame: { width: 236, height: 236, borderRadius: 18, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center", marginBottom: 18 },
  label: { alignSelf: "stretch", color: COLORS.textLight, fontSize: 12, marginBottom: 7, marginTop: 8 },
  input: { alignSelf: "stretch", height: 50, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, color: COLORS.text, paddingHorizontal: 13, backgroundColor: COLORS.surface },
  button: { alignSelf: "stretch", height: 52, borderRadius: 14, backgroundColor: COLORS.primary, marginTop: 18, alignItems: "center", justifyContent: "center" },
  buttonText: { color: COLORS.white, fontWeight: "700" },
};
