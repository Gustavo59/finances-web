import { Button, DatePicker, Segmented, Space } from "antd";
import { LeftOutlined, RightOutlined } from "@ant-design/icons";
import { capitalize } from "../utils/text";
import dayjs, { type Dayjs } from "dayjs";

export type Granularity = "weeks" | "months" | "years";

export interface Period {
  granularity: Granularity;
  anchor: Dayjs;
}

const UNIT: Record<Granularity, "week" | "month" | "year"> = {
  weeks: "week",
  months: "month",
  years: "year",
};

const PICKER: Record<Granularity, "week" | "month" | "year"> = UNIT;

export function getPeriodRange(period: Period): { from: Dayjs; to: Dayjs } {
  const unit = UNIT[period.granularity];
  return { from: period.anchor.startOf(unit), to: period.anchor.endOf(unit) };
}

export function formatPeriodLabel(period: Period): string {
  const unit = UNIT[period.granularity];
  if (period.granularity === "months") return capitalize(period.anchor.format("MMMM YYYY"));
  if (period.granularity === "years") return period.anchor.format("YYYY");
  if (period.anchor.isSame(dayjs(), unit)) return "Esta semana";
  const { from, to } = getPeriodRange(period);
  return `${from.format("DD/MM")} – ${to.format("DD/MM")}`;
}

/** "This month" style period control, mirroring Wallet by BudgetBakers: a
 * label showing the current period, prev/next arrows that step by whatever
 * granularity is active (day-of-week aware for weeks, calendar month/year
 * otherwise), and a popover to jump directly to a period or switch
 * granularity. Drives which range Cash Flow / Expenses Structure query —
 * unlike Wallet, doesn't also affect Balance/Projection/Commitments, which
 * stay anchored to "now" regardless of the period being browsed.
 */
export function PeriodSelector({
  period,
  onChange,
}: {
  period: Period;
  onChange: (period: Period) => void;
}) {
  const unit = UNIT[period.granularity];

  return (
    <Space>
      <Button
        icon={<LeftOutlined />}
        aria-label="Período anterior"
        onClick={() => onChange({ ...period, anchor: period.anchor.subtract(1, unit) })}
      />
      <DatePicker
        className="period-selector-trigger"
        aria-label="Período"
        picker={PICKER[period.granularity]}
        value={period.anchor}
        onChange={(date: Dayjs | null) => date && onChange({ ...period, anchor: date })}
        allowClear={false}
        inputReadOnly
        suffixIcon={null}
        format={() => formatPeriodLabel(period)}
        panelRender={(panelNode) => (
          <div>
            <Segmented<Granularity>
              block
              value={period.granularity}
              onChange={(granularity) => onChange({ granularity, anchor: dayjs() })}
              options={[
                { label: "Semanas", value: "weeks" },
                { label: "Meses", value: "months" },
                { label: "Anos", value: "years" },
              ]}
              style={{ margin: 8 }}
            />
            {panelNode}
          </div>
        )}
      />
      <Button
        icon={<RightOutlined />}
        aria-label="Próximo período"
        onClick={() => onChange({ ...period, anchor: period.anchor.add(1, unit) })}
      />
    </Space>
  );
}
