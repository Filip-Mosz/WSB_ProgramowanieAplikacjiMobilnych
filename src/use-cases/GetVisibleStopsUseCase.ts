import {GeoBoundingBox} from "@/src/domain/value-objects/GeoBoundingBox";
import {SqliteStopRepository} from "@/src/infrastructure/storage/SqliteStopRepository";

interface Stop {
    stopId: number;
    stopName: string;
    stopLat: number;
    stopLon: number;
}

export class GetVisibleStopsUseCase {
    constructor(
        private readonly repository: SqliteStopRepository
    ) {}

    async execute(
        bbox: GeoBoundingBox
    ): Promise<Stop[]> {
        if (!bbox.shouldRenderMarkers()) {
            return [];
        }

        return this.repository.getStopsInBoundingBox(bbox);
    }
}