import { translateOr, useTranslate } from "@/shared";
import { Button, Input, Label, Notice, RadioGroup, RadioGroupItem, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui";
import { X } from "lucide-react";
import type { Dispatch } from "react";
import type { AssessmentForm, FormQuestion, QuestionOption, RuleCondition, RuleOperator } from "../../types/assessment-form";
import { VALUE_OPERATORS, findQuestion, operatorText, operatorsFor, ruleSourcesFor } from "../../utils/assessment-form";
import type { BuilderAction } from "../../utils/form-builder";
import { useFormConfig } from "./form-config-context";

const shorten = (text: string, max = 40) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** Values a condition can compare with: the source's options (with Other), Yes/No, or free text. */
function valueChoices(source: FormQuestion | undefined, otherLabel: string, yes: string, no: string): QuestionOption[] | null {
  if (!source) return null;
  if (source.type === "yesno") return [{ code: "YES", label: yes }, { code: "NO", label: no }];
  const options = [...(source.options ?? []), ...(source.extraOptions ?? [])];
  if (options.length === 0) return null;
  return source.allowOther ? [...options, { code: "OTHER", label: otherLabel }] : options;
}

interface QuestionRuleEditorProps {
  form: AssessmentForm;
  question: FormQuestion;
  dispatch: Dispatch<BuilderAction>;
}

/** "Show this question only when…": conditions on earlier questions, joined by all or any. */
export function QuestionRuleEditor({ form, question, dispatch }: Readonly<QuestionRuleEditorProps>) {
  const { t } = useTranslate();
  const tr = (key: string, fallback: string) => translateOr(t, key, fallback);
  const config = useFormConfig();
  const rule = question.rule;
  if (!rule) return null;
  const sources = ruleSourcesFor(form, question.id, config);
  const id = question.id;

  const setCondition = (index: number, patch: Partial<RuleCondition>) => dispatch({ type: "updateCondition", questionId: id, index, patch });

  return (
    <div className="space-y-3 rounded-lg border border-border bg-page p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-ink-950">{tr("ES_PM_ASSESSMENT_SHOW_ONLY_WHEN", "Show this question only when…")}</span>
        <button type="button" className="livelihood-link-button" onClick={() => dispatch({ type: "setRuleMode", questionId: id, mode: "always" })}>
          {tr("ES_PM_ASSESSMENT_REMOVE_RULE", "Remove rule (always show)")}
        </button>
      </div>

      {sources.length === 0 ? (
        <Notice variant="warning">
          {tr("ES_PM_ASSESSMENT_NO_EARLIER_QUESTION", "There is no earlier question to build a rule on. Move this question down or add one above it.")}
        </Notice>
      ) : null}

      {rule.conditions.map((condition, index) => {
        const source = findQuestion(form, condition.questionId);
        const needsValue = VALUE_OPERATORS.includes(condition.operator);
        // Only the operators the source's type allows (MDMS); an older rule keeps its current one listed.
        const allowed = operatorsFor(source, config);
        const operators = allowed.includes(condition.operator) ? allowed : [condition.operator, ...allowed];
        const choices = valueChoices(source, tr("ES_PM_ASSESSMENT_OTHER", "Other"), tr("CORE_COMMON_YES", "Yes"), tr("CORE_COMMON_NO", "No"));
        return (
          <div key={index} className="flex flex-wrap items-center gap-2" data-testid="rule-condition">
            <Select value={condition.questionId || undefined} onValueChange={(value) => setCondition(index, { questionId: value })}>
              <SelectTrigger className="h-9 w-72" aria-label={tr("ES_PM_ASSESSMENT_RULE_QUESTION", "Question")}>
                <SelectValue placeholder={tr("ES_PM_ASSESSMENT_PICK_QUESTION", "Pick a question")} />
              </SelectTrigger>
              <SelectContent>
                {sources.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.id} · {shorten(item.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={condition.operator}
              onValueChange={(value) => setCondition(index, { operator: value as RuleOperator, ...(VALUE_OPERATORS.includes(value as RuleOperator) ? {} : { value: "" }) })}
            >
              <SelectTrigger className="h-9 w-52" aria-label={tr("ES_PM_ASSESSMENT_RULE_OPERATOR", "Condition")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {operators.map((operator) => (
                  <SelectItem key={operator} value={operator}>
                    {operatorText(operator, tr, config)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {needsValue ? (
              condition.operator === "countGreaterThan" ? (
                <Input
                  type="number"
                  min={0}
                  className="h-9 w-24"
                  aria-label={tr("ES_PM_ASSESSMENT_RULE_VALUE", "Value")}
                  value={condition.value ?? ""}
                  onChange={(event) => setCondition(index, { value: event.target.value })}
                />
              ) : choices ? (
                <Select value={condition.value || undefined} onValueChange={(value) => setCondition(index, { value })}>
                  <SelectTrigger className="h-9 w-56" aria-label={tr("ES_PM_ASSESSMENT_RULE_VALUE", "Value")}>
                    <SelectValue placeholder={tr("ES_PM_ASSESSMENT_CHOOSE", "Choose…")} />
                  </SelectTrigger>
                  <SelectContent>
                    {choices.map((option) => (
                      <SelectItem key={option.code} value={option.code}>
                        {option.label || option.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  className="h-9 w-56"
                  aria-label={tr("ES_PM_ASSESSMENT_RULE_VALUE", "Value")}
                  value={condition.value ?? ""}
                  onChange={(event) => setCondition(index, { value: event.target.value })}
                />
              )
            ) : null}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`${tr("ES_PM_ASSESSMENT_REMOVE_CONDITION", "Remove condition")} ${index + 1}`}
              onClick={() => dispatch({ type: "removeCondition", questionId: id, index })}
            >
              <X />
            </Button>
          </div>
        );
      })}

      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className="livelihood-link-button" onClick={() => dispatch({ type: "addCondition", questionId: id })}>
          + {tr("ES_PM_ASSESSMENT_ADD_CONDITION", "Add another condition")}
        </button>
        {rule.conditions.length > 1 ? (
          <div className="flex flex-wrap items-center gap-3 text-sm text-ink-950">
            {tr("ES_PM_ASSESSMENT_SHOW_WHEN", "Show when")}
            <RadioGroup
              value={rule.join}
              onValueChange={(value) => dispatch({ type: "setRuleJoin", questionId: id, join: value as "all" | "any" })}
              className="flex items-center gap-4"
              aria-label={tr("ES_PM_ASSESSMENT_RULE_JOIN", "All or any")}
            >
              <Label className="flex items-center gap-2 font-normal">
                <RadioGroupItem value="all" />
                {tr("ES_PM_ASSESSMENT_ALL_TRUE", "all of these are true")}
              </Label>
              <Label className="flex items-center gap-2 font-normal">
                <RadioGroupItem value="any" />
                {tr("ES_PM_ASSESSMENT_ANY_TRUE", "any of these is true")}
              </Label>
            </RadioGroup>
          </div>
        ) : null}
      </div>
    </div>
  );
}
