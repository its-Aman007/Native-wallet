import { CameraView, useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { COLORS } from "../../../constants/colors";
import { parseUpiQr } from "../../../utils/upi";

export default function ScanQrScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  if (!permission) return <View style={styles.container} />;
  if (!permission.granted) {
    return (
      <View style={styles.permission}>
        <Ionicons name="qr-code-outline" size={48} color={COLORS.primary} />
        <Text style={styles.title}>Camera access needed</Text>
        <Text style={styles.subtitle}>Allow camera access to scan UPI QR codes.</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Allow camera</Text>
        </TouchableOpacity>
      </View>
    );
  }

  function handleBarcode({ data }) {
    if (scanned) return;
    const payment = parseUpiQr(data);
    if (!payment) return;
    setScanned(true);
    router.replace({
      pathname: "/(root)/send-money",
      params: payment,
    });
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={styles.camera}
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={handleBarcode}
      />
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.frame} />
        <Text style={styles.scanText}>Align a UPI QR code inside the frame</Text>
      </View>
    </View>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: "#000" },
  camera: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  back: { position: "absolute", top: 18, left: 18, width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center" },
  frame: { width: 260, height: 260, borderRadius: 24, borderWidth: 3, borderColor: COLORS.primary, backgroundColor: "transparent" },
  scanText: { color: COLORS.white, fontSize: 13, fontWeight: "700", marginTop: 18, backgroundColor: "rgba(0,0,0,.55)", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 },
  permission: { flex: 1, backgroundColor: COLORS.background, alignItems: "center", justifyContent: "center", padding: 28 },
  title: { color: COLORS.text, fontSize: 22, fontWeight: "700", marginTop: 14 },
  subtitle: { color: COLORS.textLight, textAlign: "center", marginTop: 8, marginBottom: 18 },
  button: { backgroundColor: COLORS.primary, borderRadius: 14, height: 50, paddingHorizontal: 24, alignItems: "center", justifyContent: "center" },
  buttonText: { color: COLORS.white, fontWeight: "700" },
};
