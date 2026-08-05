import { proxyChatAttachment } from '@/src/server/chatAttachmentProxy';

export function GET(request: Request, { id, attachmentId }: Record<string, string>) {
  return proxyChatAttachment(request, Number(id), Number(attachmentId));
}
