import {useEffect, useState} from "react";
import {SaveSyncEndpoint} from "Frontend/generated/endpoints";
import GameSaveDto from "Frontend/generated/org/gameyfin/app/saves/dto/GameSaveDto";
import SaveVersionsTable from "Frontend/components/general/SaveVersionsTable";
import {useSaveSyncEnabled} from "Frontend/util/saveSync";

export default function GameSaves({gameId}: { gameId: number }) {
    const enabled = useSaveSyncEnabled();
    const [saves, setSaves] = useState<GameSaveDto[]>([]);

    async function reload() {
        const mine = await SaveSyncEndpoint.getMySaves();
        setSaves(mine.filter(save => save.gameId === gameId));
    }

    useEffect(() => {
        if (enabled) void reload();
    }, [enabled, gameId]);

    if (!enabled || saves.length === 0) return null;

    return (
        <section aria-labelledby="game-saves" className="flex min-w-0 flex-col gap-4">
            <h2 id="game-saves" className="text-xl font-semibold">Cloud saves</h2>
            <SaveVersionsTable saves={saves} label="Cloud saves for this game" onChange={reload}/>
        </section>
    );
}
