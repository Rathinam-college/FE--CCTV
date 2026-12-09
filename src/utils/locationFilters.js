const normalizeLocationValue = (val) => {
  const normalized = String(val || '').trim().toUpperCase();
  return normalized === '—' || normalized === 'N/A' ? '' : normalized;
};

const defaultGetLocation = (item) => ({
  college: item?.divisionName,
  block: item?.block,
  floor: item?.floor,
  room: item?.room,
});

/**
 * Computes cascaded Floor and Room filter options and scoped counts
 * for device inventory filter bars based on active college, block, and floor filters.
 */
export const getCascadedLocationFilters = ({
  items = [],
  allLocations = [],
  currentSite = null,
  collegeFilter = 'ALL',
  blockFilter = 'ALL',
  floorFilter = 'ALL',
  getLocation = defaultGetLocation,
}) => {
  const targetCollege = collegeFilter !== 'ALL' ? normalizeLocationValue(collegeFilter) : '';
  const targetBlock = blockFilter !== 'ALL' ? normalizeLocationValue(blockFilter) : '';
  const targetFloor = floorFilter !== 'ALL' ? normalizeLocationValue(floorFilter) : '';

  const floorsSet = new Set();
  const roomsSet = new Set();

  const collectFromEntry = (blockVal, floorVal, roomVal) => {
    const locBlock = normalizeLocationValue(blockVal);
    const locFloor = normalizeLocationValue(floorVal);
    const locRoom = normalizeLocationValue(roomVal);

    const matchBlock = !targetBlock || locBlock === targetBlock;
    const matchFloor = !targetFloor || locFloor === targetFloor;

    if (matchBlock && locFloor) {
      floorsSet.add(locFloor);
    }
    if (matchBlock && matchFloor && locRoom) {
      roomsSet.add(locRoom);
    }
  };

  allLocations.forEach((loc) => collectFromEntry(loc.block, loc.floor, loc.room));
  if (currentSite) {
    collectFromEntry(currentSite.block, currentSite.floor, currentSite.room);
  }

  const floorCounts = {};
  const roomCounts = {};
  let floorAllCount = 0;
  let roomAllCount = 0;

  items.forEach((item) => {
    const raw = getLocation(item) || {};
    const itemCollege = normalizeLocationValue(raw.college);
    const itemBlock = normalizeLocationValue(raw.block);
    const itemFloor = normalizeLocationValue(raw.floor);
    const itemRoom = normalizeLocationValue(raw.room);

    const matchCollege = !targetCollege || itemCollege === targetCollege;
    const matchBlock = !targetBlock || itemBlock === targetBlock;
    const matchFloor = !targetFloor || itemFloor === targetFloor;

    if (matchCollege && matchBlock) {
      floorAllCount += 1;
      if (itemFloor) {
        floorsSet.add(itemFloor);
        floorCounts[itemFloor] = (floorCounts[itemFloor] || 0) + 1;
      }
      if (matchFloor) {
        roomAllCount += 1;
        if (itemRoom) {
          roomsSet.add(itemRoom);
          roomCounts[itemRoom] = (roomCounts[itemRoom] || 0) + 1;
        }
      }
    }
  });

  return {
    filterFloors: Array.from(floorsSet).sort(),
    filterRooms: Array.from(roomsSet).sort(),
    floorCounts,
    roomCounts,
    floorAllCount,
    roomAllCount,
  };
};
