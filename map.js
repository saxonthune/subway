let width = 500;
let height = 500;

let svg = d3.select("body").append("svg").attr("viewBox", '0 0 ' + width + ' ' + height);
let container = svg.append('g');

let zoomed = () => {
  container.attr("transform", d3.event.transform);
    container.selectAll('.stop').attr('r', (2.0 / d3.event.transform.k));
    container.selectAll('.home').attr('r', (3.0 / d3.event.transform.k));
}
let zoom = d3.zoom()
.scaleExtent([0.7, 5])
.on("zoom", zoomed);
svg.call(zoom);

let maxTravelTime = 70 * 60;

//let hourLine = container.append("circle").attr("class", "hour").attr("cx", width/2).attr("cy", height/2).attr('r', 60*60/maxTravelTime * 250) // .attr('opacity', 0);
let hourLineSvgSize = 60 * 60 / maxTravelTime * width;

let createHourCircle= (href) => {
    return container.append("image").attr("xlink:href", href).attr("x", (width - hourLineSvgSize) / 2).attr("y", (height - hourLineSvgSize) / 2).attr("width", hourLineSvgSize).attr("height", hourLineSvgSize);
}

let hourCircleBlank = createHourCircle('OneHourWithoutLabel.svg');
let hourCircle = createHourCircle('OneHour.svg').attr('opacity', 0);

let {stations, lines} = subway;
        
window.travelTimes = null;

let defaultStop = '127'; // times sq

let updateSelectedStationDisplay = (stationId) => {
    if (!stationId) {
        document.getElementById('stationName').innerHTML = '';
        return;
    }
    
    let station = stations[stationId];
    
    let stationLine = null;
    for (let lineId of Object.keys(lines)) {
        if (lines[lineId].stations.includes(stationId)) {
            stationLine = lineId;
            break; // Get the first line found
        }
    }
    
    let lineText = stationLine ? ' (' + stationLine + ')' : '';
    document.getElementById('stationName').innerHTML = station.name + lineText;
}

let computeStationPositions = (originStationId, travelTimes) => {
    let originLat = stations[originStationId || defaultStop].lat;
    let originLon = stations[originStationId || defaultStop].lon;

    let positions = {};
    for (let stationId of Object.keys(stations)) {
        let {lat, lon} = stations[stationId];

        let deltaY = lat - originLat;
        let deltaX = (lon - originLon) * 0.767;
        let angle = Math.atan2(deltaY, deltaX) + 30 / 180 * Math.PI;
        let origDist = Math.sqrt(Math.pow(deltaX, 2) + Math.pow(deltaY, 2));

        let dist;
        if (window.useSpatialDistance || !travelTimes) {
            dist = origDist * 5;
        } else {
            dist = (travelTimes[stationId]) / maxTravelTime;
        }
        positions[stationId] = {x: Math.cos(angle) * dist, y: Math.sin(angle) * dist};
    }

    return positions;
}

let tooltip = document.createElement('div');
tooltip.setAttribute('class', 'tooltip');
tooltip.style.display = 'none';
document.body.appendChild(tooltip);

let shouldHideTooltip = true;
let addClickHandlers = (selection) => {
    selection.on('click', (d) => {
        if (d3.event.ctrlKey || d3.event.metaKey) {
            window.homeStationId = d; // keep selection for travel time
            addStationToList();
        } else {
            setHomeStationId(d);
        }
      }).on('mouseenter', (d) => {
        shouldHideTooltip = false;
      tooltip.style.top = (d3.event.pageY + 10) + 'px';
        tooltip.style.left = (d3.event.pageX + 10) + 'px';
        tooltip.style.display = 'block';
        let innerHTML = "<strong>" + stations[d].name + "</strong><br/>";
        if (travelTimes) {
            let minutesAway = (travelTimes[d] / 60 | 0);
            innerHTML += minutesAway + ' minutes away';
        }
        tooltip.innerHTML = innerHTML;
  }).on('mouseleave', (d) => {
        shouldHideTooltip = true;
        setTimeout(() => {
            if (shouldHideTooltip) tooltip.style.display = 'none';
        }, 100);
  })
}

let setStationPositions = (stationPositions) => {
  let xValue = (stationId) => stationPositions[stationId].x;
  let yValue = (stationId) => stationPositions[stationId].y;
  let allStationIds = Object.keys(stations);
  let xScale = d3.scaleLinear().range([0, width]).domain([ -1, 1 ]);
  let yScale = d3.scaleLinear().range([height, 0]).domain([ -1, 1 ]);
  let xMap = (x) => xScale(xValue(x));
  let yMap = (y) => yScale(yValue(y));
    let stationPositionIsReasonable = (stationId) => {
        let x = xValue(stationId);
        let y = yValue(stationId);
        return x > -5 && x < 5 && y > -5 && y < 5;
    }

  let lineFunc = d3.line().x(xMap).y(yMap).curve(d3.curveNatural);
    let createLine = (subwayLine) => {
        return lineFunc(subwayLine.stations.filter(stationPositionIsReasonable));
    }
    
    let lineSelection = container.selectAll('.line').data(Object.values(lines));
  lineSelection.enter().append('path').attr('class', 'line').attr('stroke', (l) => l.color).attr('stroke-width', 3).merge(lineSelection).transition().attr('d', createLine).attr('fill', 'none');

    let stopSelection = container.selectAll('.stop').data(Object.keys(stations));
  let merged = stopSelection.enter().append('circle').attr('class', 'stop').attr('r', '2').attr('fill', 'black').merge(stopSelection);
    merged.transition().attr('cx', xMap).attr('cy', yMap);
    addClickHandlers(merged);
    
    let homeSelection = container.selectAll('.home').data([1]);
    merged = homeSelection.enter().append('circle').attr('class', 'home').attr('r', '3').attr('fill', 'white').attr('stroke', 'black').attr('stroke-width', 2).merge(homeSelection);
    merged.transition().attr('cx', () => xScale(0)).attr('cy', () => yScale(0));
    addClickHandlers(merged);
}

let updateMap = (homeStationId, schedule) => {
    if (homeStationId) {
        hourCircleBlank.transition().attr('opacity', 0);
        hourCircle.transition().attr('opacity', 1);
        document.getElementById('initial').style.display = 'none';
        document.getElementById('explanation').style.display = 'block';
    }
    
    if (homeStationId && schedule) {
        computeTravelTimes(homeStationId, schedule, (times) => {
            window.travelTimes = times;
            setStationPositions(computeStationPositions(homeStationId, times));
            updateSavedStationsList();
        })
    } else {
        setStationPositions(computeStationPositions(null, null));
        updateSavedStationsList();
    }
}

window.homeStationId = null;
window.schedule = 'weekday_8am';
window.savedStations = [];

window.addStationToList = () => {
    if (!window.homeStationId) {
        return;
    }
    
    if (window.savedStations.find(saved => saved.id === window.homeStationId)) {
        return;
    }
    
    let station = stations[window.homeStationId];
    let stationLine = null;
    for (let lineId of Object.keys(lines)) {
        if (lines[lineId].stations.includes(window.homeStationId)) {
            stationLine = lineId;
            break;
        }
    }
    
    window.savedStations.push({
        id: window.homeStationId,
        name: station.name,
        line: stationLine
    });
    
    updateSavedStationsList();
}

window.removeStationFromList = (stationId) => {
    window.savedStations = window.savedStations.filter(saved => saved.id !== stationId);
    updateSavedStationsList();
}

window.clearStationList = () => {
    if (window.savedStations.length === 0) {
        return;
    }
    
    if (confirm('Are you sure you want to clear all saved stations?')) {
        window.savedStations = [];
        updateSavedStationsList();
    }
}

let updateSavedStationsList = () => {
    let container = document.getElementById('savedStationsList');
    
    if (window.savedStations.length === 0) {
        container.innerHTML = '<div style="opacity: 0.5; font-size: 12px;">No stations saved</div>';
        document.getElementById('clearListBtn').style.display = 'none';
        return;
    }
    
    document.getElementById('clearListBtn').style.display = 'block';
    
    let html = '';
    window.savedStations.forEach(saved => {
        let lineText = saved.line ? ' (' + saved.line + ')' : '';
        let travelTimeText = '';
        
        // Calculate travel time if we have a selected station and travel times are available
        if (window.homeStationId && window.travelTimes && window.travelTimes[saved.id]) {
            let minutes = Math.round(window.travelTimes[saved.id] / 60);
            travelTimeText = `<span style="color: #9fa8da; font-weight: bold; font-size: 14px; margin-right: 8px;">${minutes}m</span>`;
        }
        
        html += `
            <div class="saved-station-item">
                <span style="flex-grow: 1;">${travelTimeText}${saved.name}${lineText}</span>
                <button class="remove-station-btn" onclick="removeStationFromList('${saved.id}')">×</button>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

let setSchedule = (schedule) => {
    window.schedule = schedule;
    updateMap(window.homeStationId, window.schedule);
}
let setHomeStationId = (homeStationId) => {
    window.homeStationId = homeStationId;
    updateSelectedStationDisplay(homeStationId);
    updateMap(window.homeStationId, window.schedule);
}

window.toggleDistanceMode = () => {
    window.useSpatialDistance = !window.useSpatialDistance;
    
    // Re-render the map with current settings
    updateMap(window.homeStationId, window.schedule);
}

updateMap(null, null);
updateSelectedStationDisplay(null);
updateSavedStationsList(); // Initialize the saved stations list
// preload 8am:
getSchedule(window.schedule, (data) => {});

$(() => {
    $('#timePicker li').click((e) => {
        let schedule = e.target.getAttribute('data-schedule');
        $('#timePicker li').removeClass('selected');
        $(e.target).addClass('selected');
        setSchedule(schedule);
    })
})
