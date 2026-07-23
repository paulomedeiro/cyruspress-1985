import type { ApprovalStep } from "./constants";

/**
 * Cadeia de aprovação hierárquica de uma peça de conteúdo.
 * Pautas sensíveis/confidenciais exigem passagem adicional pelo diretor de redação.
 */
export function makeApprovalChainSteps(sensitive: boolean): ApprovalStep[] {
  return sensitive
    ? ["editor_editoria", "editor_canal", "chefe_redacao", "diretor", "publicacao"]
    : ["editor_editoria", "editor_canal", "chefe_redacao", "publicacao"];
}
