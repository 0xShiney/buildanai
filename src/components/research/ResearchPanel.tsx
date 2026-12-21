"use client";

import { useState } from "react";
import { Check, Flask, LockSimple, Sparkle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Mono } from "@/components/ui/mono";
import {
  RESEARCH_BRANCHES,
  getResearchNode,
  getResearchNodesByBranch,
  type ResearchNodeId,
} from "@/data/research";
import {
  canUnlockResearch,
  getResearchNodeState,
  getResearchRpPerDay,
  type ResearchNodeState,
} from "@/game";
import { t, type MessageKey } from "@/i18n";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGameStore } from "@/store/useGameStore";

function rpText(value: number): string {
  return Number.isInteger(value) ? formatNumber(value, 0) : formatNumber(value, 1);
}

/** Research tree: three branches, RP income, node detail, and Unlock. */
export function ResearchPanel() {
  const game = useGameStore((state) => state.game);
  const unlockResearchNode = useGameStore((state) => state.unlockResearchNode);
  const [selectedId, setSelectedId] = useState<ResearchNodeId>("p1");

  if (!game) return null;
  const rpPerDay = getResearchRpPerDay(game);
  const selected = getResearchNode(selectedId);
  const selectedState = getResearchNodeState(game, selected.id);
  const selectedName = t(`research.node.${selected.id}.name` as MessageKey);
  const canUnlock = canUnlockResearch(game, selected.id);
  const selectedRequires = selected.requires.map((id) =>
    t(`research.node.${id}.name` as MessageKey),
  );
  const selectedLockedByNode = selected.requires.some(
    (id) => !game.research.unlocked.includes(id),
  );
  const selectedNeedsPpa =
    selected.requiresPpa === true && game.ppaStatus !== "active";

  return (
    <div className="flex flex-col gap-4">
      {/* RP summary */}
      <section
        className="surface flex items-center justify-between gap-3 p-3"
        data-tutorial="research-rp"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-primary">
            <Flask size={16} weight="fill" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {t("research.rp")}
            </p>
            <Mono
              className="block text-base font-semibold leading-tight text-primary"
              aria-label={t("research.rpAria")}
            >
              {t("research.rpValue", { rp: rpText(game.research.rp) })}
            </Mono>
          </div>
        </div>
        <div className="text-right">
          <Mono className="block text-xs font-medium text-foreground">
            {t("research.rpPerDay", { rp: rpText(rpPerDay) })}
          </Mono>
          {game.research.universityDays > 0 && (
            <Mono className="block text-[10px] text-muted-foreground">
              {t("inbox.daysLeft", { days: game.research.universityDays })}
            </Mono>
          )}
        </div>
      </section>

      {/* Tree */}
      <section
        className="surface overflow-x-auto p-3"
        data-tutorial="research-tree"
        aria-label={t("research.treeAria")}
      >
        <div className="grid min-w-[660px] grid-cols-3 gap-3">
          {RESEARCH_BRANCHES.map((branch) => {
            const nodes = getResearchNodesByBranch(branch);
            return (
              <div key={branch} className="flex min-w-0 flex-col gap-1.5">
                <h3 className="px-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {t(`research.branch.${branch}` as MessageKey)}
                </h3>
                <div className="flex flex-col gap-1.5">
                  {nodes.map((node, index) => {
                    const state = getResearchNodeState(game, node.id);
                    const name = t(`research.node.${node.id}.name` as MessageKey);
                    const isSelected = node.id === selectedId;
                    return (
                      <div key={node.id} className="flex flex-col gap-1.5">
                        {index > 0 && (
                          <span
                            aria-hidden="true"
                            className={cn(
                              "ml-4 h-2 w-px",
                              state === "done" ? "bg-primary" : "bg-border",
                            )}
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedId(node.id)}
                          aria-pressed={isSelected}
                          className={cn(
                            "flex w-full min-w-0 items-center gap-2 rounded-md border px-2.5 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                            state === "done" &&
                              "border-primary/50 bg-primary/10 text-foreground",
                            state === "available" &&
                              "border-primary/60 bg-background text-foreground hover:border-primary",
                            state === "unaffordable" &&
                              "border-border bg-background text-foreground/80 hover:border-primary/40",
                            state === "locked" &&
                              "border-border bg-background/50 text-muted-foreground",
                            isSelected && "ring-1 ring-primary",
                          )}
                        >
                          <span className="shrink-0">
                            {state === "done" ? (
                              <Check size={13} weight="bold" className="text-primary" />
                            ) : state === "locked" ? (
                              <LockSimple size={13} />
                            ) : (
                              <Sparkle
                                size={13}
                                weight={state === "available" ? "fill" : "regular"}
                                className={
                                  state === "available" ? "text-primary" : undefined
                                }
                              />
                            )}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[11px] font-medium">
                            {name}
                          </span>
                          <Mono className="shrink-0 text-[10px] text-muted-foreground">
                            {node.start ? t("research.unlocked") : t("research.cost", { cost: node.cost })}
                          </Mono>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Detail */}
      <section className="surface flex flex-col gap-3 p-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-primary">
            {selectedState === "done"
              ? t("research.unlocked")
              : stateLabel(selectedState)}
          </p>
          <h3 className="mt-1 text-base font-semibold leading-tight">
            {selectedName}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            {t(`research.node.${selected.id}.desc` as MessageKey)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <Mono className="rounded-sm border border-border bg-background px-2 py-1">
            {selected.start ? t("research.unlocked") : t("research.cost", { cost: selected.cost })}
          </Mono>
          {selectedState === "unaffordable" && (
            <span className="text-red-300">
              {t("research.needRp", { cost: selected.cost })}
            </span>
          )}
          {selectedState === "locked" && selectedLockedByNode && (
            <span className="text-muted-foreground">
              {t("research.needNode", { node: selectedRequires.join(", ") })}
            </span>
          )}
          {selectedState === "locked" && selectedNeedsPpa && !selectedLockedByNode && (
            <span className="text-muted-foreground">{t("research.needPpa")}</span>
          )}
        </div>

        <Button
          type="button"
          disabled={!canUnlock}
          onClick={() => unlockResearchNode(selected.id)}
          aria-label={t("research.unlockAria", {
            node: selectedName,
            cost: selected.cost,
          })}
          className="w-full justify-between"
        >
          <span>
            {selectedState === "done" ? t("research.unlocked") : t("research.unlock")}
          </span>
          {selectedState !== "done" && !selected.start && (
            <Mono>{t("research.cost", { cost: selected.cost })}</Mono>
          )}
        </Button>
      </section>
    </div>
  );
}

function stateLabel(state: ResearchNodeState): string {
  if (state === "available") return t("research.available");
  if (state === "unaffordable") return t("research.unaffordable");
  return t("research.locked");
}
