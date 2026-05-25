import AppIntents
import UIKit

// MARK: - Log Expense Intent

@available(iOS 16.0, *)
struct LogExpenseIntent: AppIntent {
    static var title: LocalizedStringResource = "Log an Expense"
    static var description = IntentDescription("Log a new expense in Still Good")

    /// Opening the app is required because the Supabase session lives in the main app process.
    static var openAppWhenRun: Bool = true

    @Parameter(title: "Amount", description: "How much did you spend?")
    var amount: Double

    @Parameter(title: "Merchant or Note", description: "Where did you spend it?", default: "")
    var note: String

    static var parameterSummary: some ParameterSummary {
        Summary("Log \(\.$amount) spent at \(\.$note)")
    }

    @MainActor
    func perform() async throws -> some IntentResult {
        let amountStr = String(amount)
        let noteEncoded = note.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        let urlString = "stillgood://add-expense?amount=\(amountStr)&note=\(noteEncoded)"
        NSLog("[StillGoodIntents] LogExpenseIntent perform — amount: %@, note: %@", amountStr, note)
        if let url = URL(string: urlString) {
            await UIApplication.shared.open(url)
            NSLog("[StillGoodIntents] Opened deep link: %@", urlString)
        } else {
            NSLog("[StillGoodIntents] Failed to construct deep link URL")
        }
        return .result()
    }
}

// MARK: - App Shortcuts (Siri phrases)

@available(iOS 16.0, *)
struct StillGoodShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: LogExpenseIntent(),
            phrases: [
                "Log an expense in \(.applicationName)",
                "Tell \(.applicationName) I spent",
                "Add expense to \(.applicationName)",
                "Record a purchase in \(.applicationName)",
            ],
            shortTitle: "Log Expense",
            systemImageName: "dollarsign.circle"
        )
    }
}
