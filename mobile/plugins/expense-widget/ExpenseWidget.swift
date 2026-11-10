import WidgetKit
import SwiftUI

/**
 * Widget ยอดวันนี้ — อ่านข้อมูลจาก App Group `__APP_GROUP__`
 * (แอปเขียนให้ทุกครั้งที่จด/sync/แก้-ลบ ผ่าน WidgetData native module แล้วสั่ง reload)
 * กลไก refresh (AC3.3): แอป reload timeline ทุกครั้งที่ข้อมูลเปลี่ยน + widget ต่ออายุ
 * เองที่เที่ยงคืนถัดไป Asia/Bangkok — ค่าใน App Group อัปเดตเมื่อเปิดแอปเท่านั้น จึงเทียบ
 * summaryDate กับวันนี้ทุกครั้งที่ render: ยอดวันเก่าไม่โชว์ใต้หัว "ยอดวันนี้"
 * (ขึ้นหัวเป็นวันที่ของยอดแทน — ทางเดียวที่ค่าจะกลับมาสดคือเปิดแอป)
 * แตะ widget → เปิดแอปที่จอจดด่วน (scheme expensetracker:// — root คือจอจดด่วน)
 */

struct TodaySummaryEntry: TimelineEntry {
  let date: Date
  let expenseSatang: Int
  let incomeSatang: Int
  let summaryDate: String
  let hasData: Bool
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> TodaySummaryEntry {
    loadEntry()
  }

  func getSnapshot(in context: Context, completion: @escaping (TodaySummaryEntry) -> Void) {
    completion(loadEntry())
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<TodaySummaryEntry>) -> Void) {
    let entry = loadEntry()
    let nextReload = nextBangkokMidnight(after: Date()) ?? Date().addingTimeInterval(30 * 60)
    completion(Timeline(entries: [entry], policy: .after(nextReload)))
  }

  private func loadEntry() -> TodaySummaryEntry {
    let defaults = UserDefaults(suiteName: "__APP_GROUP__")
    let hasData = defaults?.object(forKey: "widget_today_date") != nil
    return TodaySummaryEntry(
      date: Date(),
      expenseSatang: defaults?.integer(forKey: "widget_today_expense_satang") ?? 0,
      incomeSatang: defaults?.integer(forKey: "widget_today_income_satang") ?? 0,
      summaryDate: defaults?.string(forKey: "widget_today_date") ?? "",
      hasData: hasData
    )
  }

  private func nextBangkokMidnight(after date: Date) -> Date? {
    var calendar = Calendar(identifier: .gregorian)
    guard let bangkok = TimeZone(identifier: "Asia/Bangkok") else { return nil }
    calendar.timeZone = bangkok
    var components = DateComponents()
    components.hour = 0
    components.minute = 0
    return calendar.nextDate(after: date, matching: components, matchingPolicy: .nextTime)
  }
}

private func formatThb(_ satang: Int) -> String {
  let formatter = NumberFormatter()
  formatter.numberStyle = .currency
  formatter.currencyCode = "THB"
  formatter.locale = Locale(identifier: "th_TH")
  return formatter.string(from: NSNumber(value: Double(satang) / 100)) ?? String(format: "฿%.2f", Double(satang) / 100)
}

private func todayBangkokString() -> String {
  let formatter = DateFormatter()
  formatter.locale = Locale(identifier: "en_US_POSIX")
  formatter.dateFormat = "yyyy-MM-dd"
  formatter.timeZone = TimeZone(identifier: "Asia/Bangkok")
  return formatter.string(from: Date())
}

private func bangkokDateLabel(from summaryDate: String) -> String {
  let parts = summaryDate.split(separator: "-")
  guard parts.count == 3, let year = Int(parts[0]) else { return "" }
  return "\(parts[2])/\(parts[1])/\(year + 543)"
}

struct ExpenseWidgetEntryView: View {
  var entry: TodaySummaryEntry

  // เทียบตอน render (ไม่ใช่ตอนสร้าง entry) — ถ้า WidgetKit reload ช้ากว่าเที่ยงคืน
  // entry ที่สร้างค้างไว้ก็ยังไม่โชว์ตัวเลขวันเก่าใต้หัว "ยอดวันนี้"
  private var isSummaryForToday: Bool {
    entry.summaryDate == todayBangkokString()
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      HStack {
        Image(systemName: "wallet.pass")
          .font(.caption)
          .foregroundColor(.secondary)
        Text(isSummaryForToday ? "ยอดวันนี้" : "ยอด \(bangkokDateLabel(from: entry.summaryDate))")
          .font(.caption)
          .foregroundColor(.secondary)
        Spacer()
      }
      if entry.hasData {
        Text(formatThb(entry.expenseSatang))
          .font(.title2)
          .fontWeight(.semibold)
          .foregroundColor(.orange)
        Text("+ \(formatThb(entry.incomeSatang))")
          .font(.footnote)
          .foregroundColor(.green)
        Spacer()
        Text(isSummaryForToday ? "แตะเพื่อจดด่วน" : "เปิดแอปเพื่ออัปเดตยอด")
          .font(.caption2)
          .foregroundColor(.secondary)
      } else {
        Spacer()
        Text("ยังไม่มีข้อมูล")
          .font(.footnote)
          .foregroundColor(.secondary)
        Text("เปิดแอป 1 ครั้งเพื่อโหลดยอด")
          .font(.caption2)
          .foregroundColor(.secondary)
        Spacer()
      }
    }
    .padding(12)
    .widgetURL(URL(string: "expensetracker://"))
  }
}

struct ExpenseWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "ExpenseTodayWidget", provider: Provider()) { entry in
      ExpenseWidgetEntryView(entry: entry)
    }
    .configurationDisplayName("ยอดวันนี้")
    .description("รายรับ-รายจ่ายวันนี้จาก Expense Tracker — แตะเพื่อจดด่วน")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}
