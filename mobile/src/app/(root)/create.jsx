import { View, Text, Alert, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native'
import React, { useState } from 'react';
import { useUser } from '@clerk/expo';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '../../../constants/api';
import { styles } from '../../../assets/styles/create.styles';  
import { COLORS } from '../../../constants/colors';


const CATEGORY = [
    { name: "Food & Drinks", icon: "fast-food" },
    { name: "Shopping", icon: "cart" },
    { name: "Transportation", icon: "car" },
    { name: "Entertainment", icon: "film" },
    { name: "Bills", icon: "receipt" },
    { name: "Income", icon: "cash" },
    { name: "Other", icon: "ellipsis-horizontal" },
]


const CreateScreen = () => {
    const router = useRouter();
    const {user} = useUser();

    const [title, setTitle] = useState("");
    const [amount, setAmount] = useState("");
    const [selectedCategory, setSelectedCategory] = useState(CATEGORY[0].name);
    const [isExpense, setIsExpense] = useState(true);
    const [isLoading, setIsLoading] = useState(false);


    const handleCreate = async () => {
        if(!title.trim() ) {
            Alert.alert("Error", "Please enter a title.");
            return;
        }
        if(!amount.trim() ) {
            Alert.alert("Error", "Please enter an amount.");
            return;
        }
        if(!selectedCategory) {
            Alert.alert("Error", "Please select a category.");
            return;
        }
        setIsLoading(true);

        try {
        const formattedAmount =isExpense? -Math.abs(parseFloat(amount)) : Math.abs(parseFloat(amount));

        const response = await fetch(`${API_URL}/transactions`, {
            method: "POST",
            headers: {
                "content-type": "application/json"
            },
            body: JSON.stringify({
                user_id: user.id,
                title: title.trim(),
                amount: formattedAmount,
                category: selectedCategory,
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || "Failed to create transaction");
        }
        Alert.alert("Success", "Transaction created successfully.");
        router.back();
    } catch (error) {
        console.error("Error creating transaction:", error);
        Alert.alert("Error", "Failed to create transaction.");
    } finally {
        setIsLoading(false);
    }
    };

  return (
    <View style={styles.container}> 
    
        <View style={styles.header}>
            <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                <Ionicons name="arrow-back" size={24} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>New Transaction</Text>

            <TouchableOpacity style={[styles.saveButtonContainer, isLoading && styles.saveButtonDisabled]} 
            onPress={handleCreate} 
            disabled={isLoading}>
                <Text style={styles.saveButton}>{isLoading ? "Saving..." : "Save"}</Text>
                {!isLoading && <Ionicons name="checkmark" size={20} color={COLORS.primary} />}
            </TouchableOpacity>

        </View>

        <View style={styles.card}>
            <View style={styles.typeSelector}>
                <TouchableOpacity
                style={[styles.typeButton, !isExpense && styles.typeButtonActive]}
                onPress={() => setIsExpense(false)}
                >
                    <Ionicons
                     name="arrow-up-circle"
                      size={22}
                       color={!isExpense ? COLORS.white : COLORS.income} 
                       style={styles.typeIcon}
                    />
                    <Text style={[styles.typeButtonText, !isExpense && styles.typeButtonTextActive]}>
                        Income
                        </Text>

                </TouchableOpacity>
{/* Income Selector */}
                <TouchableOpacity
                style={[styles.typeButton, isExpense && styles.typeButtonActive]}
                onPress={() => setIsExpense(true)}
                >
                    <Ionicons
                     name="arrow-down-circle"
                      size={22}
                       color={isExpense ? COLORS.white : COLORS.expense} 
                       style={styles.typeIcon}
                    />
                    <Text style={[styles.typeButtonText, isExpense && styles.typeButtonTextActive]}>
                        Expense
                        </Text>

                </TouchableOpacity>

            </View>
            {/* Amount Container */}
            <View style={styles.inputContainer}>
                <Text style={styles.currencySymbol}>$</Text>
                <TextInput
                    style={styles.amountInput}
                    placeholder="0.00"
                    placeholderTextColor={COLORS.textLight}
                    keyboardType="numeric"
                    value={amount}
                    onChangeText={setAmount}
                    

                />
            </View>
            {/* Input Container */}
            <View style={styles.inputContainer}>
                <Ionicons
                name="create-outline"
                size={20}
                color={COLORS.textLight}
                style={styles.inputIcon}
                />
                <TextInput
                    style={styles.input}
                    placeholder="Transaction Title"
                    placeholderTextColor={COLORS.textLight}
                    value={title}
                    onChangeText={setTitle}
                />
            </View>
            {/* Title   */}
            <Text style={styles.sectionTitle}>
                <Ionicons name="pricetag-outline" size={16} color={COLORS.textLight} />
                Category
            </Text>


            <View style={styles.categoryGrid}>
                {CATEGORY.map((category) => (
                    <TouchableOpacity
                        key={category.name}
                        style={[styles.categoryButton, selectedCategory === category.name && styles.categoryButtonActive]}
                        onPress={() => setSelectedCategory(category.name)}
                    >
                        <Ionicons
                            name={category.icon}
                            size={16}
                            color={selectedCategory === category.name ? COLORS.white : COLORS.text}
                        />


                        <Text style={[styles.categoryButtonText, selectedCategory === category.name && styles.categoryButtonTextActive]}>
                            {category.name}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
        {isLoading && (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
        )}
      
    </View>
  )
}

export default CreateScreen