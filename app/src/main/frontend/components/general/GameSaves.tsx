import {useEffect, useRef, useState} from "react";
import {toast} from "@heroui/react";
import {SaveSyncEndpoint} from "Frontend/generated/endpoints";
import GameSaveDto from "Frontend/generated/org/gameyfin/app/saves/dto/GameSaveDto";
import SaveVersionsTable from "Frontend/components/general/SaveVersionsTable";
import {useSaveSyncEnabled} from "Frontend/util/saveSync";

export default function GameSaves({gameId}: { gameId: number }) {
    const enabled = useSaveSyncEnabled();
    const [saves, setSaves] = useState<GameSaveDto[]>([]);
    const shownGame = useRef(gameId);
    shownGame.current = gameId;

    async function reload() {
        try {
            const loaded = await SaveSyncEndpoint.getMySavesForGame(gameId);
            // Navigating to another game while this loaded must not show these saves there
            if (shownGame.current === gameId) setSaves(loaded);
        } catch (e: any) {
            toast.danger("Could not load cloud saves", {description: e?.message});
        }
    }

    useEffect(() => {
        setSaves([]);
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
