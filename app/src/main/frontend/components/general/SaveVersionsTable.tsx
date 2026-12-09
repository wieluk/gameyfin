import {useState} from "react";
import {Button, Chip, Table, toast, Tooltip} from "@heroui/react";
import {DownloadSimpleIcon, LockKeyIcon, LockKeyOpenIcon, TrashIcon} from "@phosphor-icons/react";
import {SaveSyncEndpoint} from "Frontend/generated/endpoints";
import GameSaveDto from "Frontend/generated/org/gameyfin/app/saves/dto/GameSaveDto";
import {SaveArchiveEndpoint} from "Frontend/endpoints/endpoints";
import {humanFileSize, timeUntil} from "Frontend/util/utils";
import ConfirmModal from "Frontend/components/general/modals/ConfirmModal";

interface SaveVersionsTableProps {
    saves: GameSaveDto[];
    label: string;
    onChange: () => Promise<void> | void;
}

export default function SaveVersionsTable({saves, label, onChange}: SaveVersionsTableProps) {
    const [pendingDeletion, setPendingDeletion] = useState<GameSaveDto>();
    const [deleting, setDeleting] = useState(false);

    async function remove(save: GameSaveDto) {
        setDeleting(true);
        try {
            await SaveSyncEndpoint.deleteSaves([save.id]);
            setPendingDeletion(undefined);
        } catch (e: any) {
            toast.danger("Could not delete this save", {description: e?.message});
        } finally {
            setDeleting(false);
        }
        await onChange();
    }

    async function toggleLock(save: GameSaveDto) {
        try {
            await SaveSyncEndpoint.setLocked(save.id, !save.locked);
        } catch (e: any) {
            toast.danger(save.locked ? "Could not unlock this save" : "Could not keep this save", {
                description: e?.message
            });
        }
        await onChange();
    }

    return (
        <>
            <Table variant="secondary">
                <Table.ScrollContainer>
                    <Table.Content aria-label={label}>
                        <Table.Header>
                            <Table.Column id="createdAt" isRowHeader>Saved</Table.Column>
                            <Table.Column id="size">Size</Table.Column>
                            <Table.Column id="device">Device</Table.Column>
                            <Table.Column id="platform">Platform</Table.Column>
                            <Table.Column id="actions">Actions</Table.Column>
                        </Table.Header>
                        <Table.Body items={saves}>
                            {(save: GameSaveDto) =>
                                <Table.Row id={save.id}>
                                    <Table.Cell>{save.createdAt ? timeUntil(save.createdAt) : "Unknown"}</Table.Cell>
                                    <Table.Cell>{humanFileSize(save.sizeBytes)}</Table.Cell>
                                    <Table.Cell>{save.deviceName ?? "Unknown device"}</Table.Cell>
                                    <Table.Cell><Chip size="sm" variant="secondary">{save.platform}</Chip></Table.Cell>
                                    <Table.Cell>
                                        <div className="flex flex-row gap-2">
                                            <Tooltip>
                                                <Tooltip.Trigger>
                                                    <Button isIconOnly size="sm" variant="ghost"
                                                            onPress={() => SaveArchiveEndpoint.downloadSave(save.id)}>
                                                        <DownloadSimpleIcon/>
                                                    </Button>
                                                </Tooltip.Trigger>
                                                <Tooltip.Content>Download this version</Tooltip.Content>
                                            </Tooltip>
                                            <Tooltip>
                                                <Tooltip.Trigger>
                                                    <Button isIconOnly size="sm" variant="ghost"
                                                            onPress={() => toggleLock(save)}>
                                                        {save.locked ? <LockKeyIcon/> : <LockKeyOpenIcon/>}
                                                    </Button>
                                                </Tooltip.Trigger>
                                                <Tooltip.Content>
                                                    {save.locked ? "Allow this version to be cleaned up" : "Keep this version forever"}
                                                </Tooltip.Content>
                                            </Tooltip>
                                            <Tooltip>
                                                <Tooltip.Trigger>
                                                    <Button isIconOnly size="sm" variant="danger"
                                                            onPress={() => setPendingDeletion(save)}>
                                                        <TrashIcon/>
                                                    </Button>
                                                </Tooltip.Trigger>
                                                <Tooltip.Content>Delete this version</Tooltip.Content>
                                            </Tooltip>
                                        </div>
                                    </Table.Cell>
                                </Table.Row>
                            }
                        </Table.Body>
                    </Table.Content>
                </Table.ScrollContainer>
            </Table>
            <ConfirmModal isOpen={pendingDeletion !== undefined}
                          onOpenChange={open => !open && setPendingDeletion(undefined)}
                          title="Delete save version"
                          confirmLabel="Delete"
                          isPending={deleting}
                          onConfirm={() => pendingDeletion && remove(pendingDeletion)}>
                <p>
                    Delete the version saved {pendingDeletion?.createdAt ? timeUntil(pendingDeletion.createdAt) : ""}
                    {pendingDeletion?.deviceName ? ` on ${pendingDeletion.deviceName}` : ""}? Deleted saves cannot be
                    recovered.
                </p>
                {pendingDeletion?.locked && <p className="text-warning">This version is marked to be kept.</p>}
            </ConfirmModal>
        </>
    );
}
