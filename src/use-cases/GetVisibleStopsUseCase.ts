import {GeoBoundingBox} from "@/src/domain/value-objects/GeoBoundingBox";
import {IStopRepository} from "@/src/domain/repositories/IStopRepository";
import {Stop} from "@/src/domain/enities/Stop";

export class GetVisibleStopsUseCase {
    constructor(
        private readonly repository: IStopRepository
    ) {}

    async execute( bbox: GeoBoundingBox ): Promise<Stop[]> {
        if (!bbox.shouldRenderMarkers()) {
            return [];
        }

        return this.repository.getStopsInBoundingBox(bbox);
    }
}