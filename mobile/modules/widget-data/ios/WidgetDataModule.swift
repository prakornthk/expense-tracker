import ExpoModulesCore
import WidgetKit

/**
 * Native bridge เขียนยอดวันนี้ลง App Group ที่ widget อ่าน (ทั้งสอง target ต้อง
 * มี entitlement App Group เดียวกัน) แล้วสั่ง WidgetCenter reload timelines
 */
public class WidgetDataModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WidgetData")

    AsyncFunction("saveTodaySummary") { (expenseSatang: Int, incomeSatang: Int, dateString: String, updatedAtIso: String) -> Bool in
      guard let defaults = UserDefaults(suiteName: "group.com.quantumatr.expensetracker") else {
        return false
      }
      defaults.set(expenseSatang, forKey: "widget_today_expense_satang")
      defaults.set(incomeSatang, forKey: "widget_today_income_satang")
      defaults.set(dateString, forKey: "widget_today_date")
      defaults.set(updatedAtIso, forKey: "widget_updated_at")
      WidgetCenter.shared.reloadAllTimelines()
      return true
    }
  }
}
