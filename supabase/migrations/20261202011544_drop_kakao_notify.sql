-- New-report alerts moved from KakaoTalk "나에게 보내기" to a Slack Incoming Webhook
-- (SLACK_WEBHOOK_URL env var), so the stored Kakao OAuth tokens are no longer used.
drop table if exists public.kakao_notify_token;
