-- Reconstructed from the verified remote migration record:
-- version: 20261014120423
-- name: revoke_public_execution_on_rls_auto_enable
-- This file records the existing remote migration. It has NOT been applied by this branch.
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
