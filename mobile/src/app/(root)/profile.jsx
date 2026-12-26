import { useClerk, useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useTransactions } from "../../../hooks/useTransactions";
import { COLORS } from "../../../constants/colors";

export default function ProfileScreen() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const { transactions, loadData } = useTransactions(user?.id);
  const email = user?.primaryEmailAddress?.emailAddress || "";
  const initials = (user?.firstName || email || "W").slice(0, 1).toUpperCase();

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const confirmSignOut = () => {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: signOut },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Profile</Text>
      <Text style={styles.subtitle}>Your account and wallet details</Text>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.name}>
          {user?.fullName || user?.firstName || "Wallet user"}
        </Text>
        <Text style={styles.email}>{email}</Text>
      </View>

      <Text style={styles.sectionTitle}>Wallet</Text>
      <View style={styles.infoCard}>
        <TouchableOpacity style={styles.infoRow} onPress={() => router.push("/(root)/my-qr")}>
          <View style={styles.infoIcon}>
            <Ionicons name="qr-code-outline" size={18} color={COLORS.primary} />
          </View>
          <Text style={styles.infoLabel}>UPI receiving profile</Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.textLight} />
        </TouchableOpacity>
        <View style={styles.separator} />
        <TouchableOpacity style={styles.infoRow} onPress={() => router.push("/(root)/payment-requests")}>
          <View style={styles.infoIcon}>
            <Ionicons name="cash-outline" size={18} color={COLORS.income} />
          </View>
          <Text style={styles.infoLabel}>Payment requests</Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.textLight} />
        </TouchableOpacity>
        <View style={styles.separator} />
        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <Ionicons name="receipt-outline" size={18} color={COLORS.primary} />
          </View>
          <Text style={styles.infoLabel}>Transactions recorded</Text>
          <Text style={styles.infoValue}>{transactions.length}</Text>
        </View>
        <View style={styles.separator} />
        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.income} />
          </View>
          <Text style={styles.infoLabel}>Account security</Text>
          <Text style={styles.infoValue}>Clerk</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.signOutButton} onPress={confirmSignOut}>
        <Ionicons name="log-out-outline" size={19} color={COLORS.expense} />
        <Text style={styles.signOutText}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 18, paddingTop: 20, paddingBottom: 28 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: "700" },
  subtitle: { color: COLORS.textLight, fontSize: 13, marginTop: 5, marginBottom: 20 },
  profileCard: {
    alignItems: "center",
    padding: 22,
    backgroundColor: COLORS.card,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 18,
    marginBottom: 24,
  },
  avatar: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarText: { color: COLORS.white, fontSize: 28, fontWeight: "700" },
  name: { color: COLORS.text, fontSize: 17, fontWeight: "700" },
  email: { color: COLORS.textLight, fontSize: 12, marginTop: 5 },
  sectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: "700", marginBottom: 12 },
  infoCard: { backgroundColor: COLORS.card, borderRadius: 16, paddingHorizontal: 15 },
  infoRow: { flexDirection: "row", alignItems: "center", paddingVertical: 15 },
  infoIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", marginRight: 11 },
  infoLabel: { flex: 1, color: COLORS.text, fontSize: 13 },
  infoValue: { color: COLORS.textLight, fontSize: 12, fontWeight: "600" },
  separator: { height: 1, backgroundColor: COLORS.border },
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingVertical: 14,
    marginTop: 20,
    backgroundColor: COLORS.card,
    borderRadius: 13,
  },
  signOutText: { color: COLORS.expense, fontSize: 14, fontWeight: "600" },
};
