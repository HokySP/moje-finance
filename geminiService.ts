
import { GoogleGenAI, Type } from "@google/genai";
import { Transaction, AIAdvice } from "./types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function getFinancialInsights(transactions: Transaction[]): Promise<AIAdvice | null> {
  if (transactions.length === 0) return null;

  const serializedTransactions = transactions.map(t => 
    `${t.date}: ${t.type === 'INCOME' ? '+' : '-'}${t.amount} CZK (${t.category} - ${t.description})`
  ).join('\n');

  const prompt = `Jsi expert na osobní finance. Analyzuj následující seznam transakcí za poslední období a poskytni užitečné rady v češtině.
  
  Transakce:
  ${serializedTransactions}
  
  Zaměř se na:
  1. Celkový přehled utrácení.
  2. Identifikaci zbytečných výdajů.
  3. Konkrétní tipy, jak ušetřit alespoň 10 % měsíčně.
  
  Odpověz ve formátu JSON podle zadaného schématu.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING, description: "Stručné shrnutí finanční situace." },
            suggestions: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING },
              description: "Seznam konkrétních doporučení."
            },
            savingsPotential: { type: Type.STRING, description: "Odhad kolik by mohl uživatel ušetřit." }
          },
          required: ["summary", "suggestions", "savingsPotential"]
        }
      }
    });

    return JSON.parse(response.text.trim()) as AIAdvice;
  } catch (error) {
    console.error("Chyba při volání Gemini API:", error);
    return null;
  }
}
