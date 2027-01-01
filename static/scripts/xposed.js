function xonNumLocale() {
    var lang = document.documentElement.lang || '';
    return /^ar(-|$)/i.test(lang) ? 'ar-u-nu-latn' : undefined;
}

function xonT(key, fallback) {
    var d = window.XON_I18N;
    return d && typeof d[key] === 'string' ? d[key] : fallback;
}

var breachesTable;

function xonDisplayName(id) {
    var map = window.XON_BREACH_NAMES;
    return (map && map[id]) || id;
}

var allBreaches = [];
var defaultLogo = 'https://xposedornot.com/static/logos/combolist.png';

function formatWithCommas(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function formatCompact(num) {
    if (num >= 1000000000) {
        return (num / 1000000000).toFixed(1).replace(/\.0$/, '') + 'B';
    }
    return formatWithCommas(num);
}

function formatDate(dateStr) {
    if (!dateStr) return xonT('unknown', 'Unknown');
    var date = new Date(dateStr);
    var options = { year: 'numeric', month: 'short' };
    return date.toLocaleDateString(xonT('dateLocale', 'en-US'), options);
}

function getRiskBadge(risk) {
    var riskClass = risk || 'unknown';
    var riskLabels = {
        'plaintext': xonT('riskPlaintext', 'Plain Text'),
        'easytocrack': xonT('riskEasy', 'Easy to Crack'),
        'hardtocrack': xonT('riskHard', 'Hard to Crack'),
        'unknown': xonT('unknown', 'Unknown')
    };
    return '<span class="risk-badge ' + riskClass + '">' + (riskLabels[riskClass] || xonT('unknown', 'Unknown')) + '</span>';
}

function getStatusBadges(breach) {
    var badges = '';
    if (!breach.verified) {
        badges += '<span class="status-badge not-verified"><i class="fas fa-times"></i> ' + xonT('notVerified', 'Not Verified') + '</span>';
    }
    if (!breach.searchable) {
        badges += '<span class="status-badge sensitive"><i class="fas fa-exclamation-triangle"></i> ' + xonT('sensitive', 'Sensitive') + '</span>';
    }
    if (!badges) {
        badges = '<span class="status-badge verified"><i class="fas fa-check"></i> ' + xonT('verified', 'Verified') + '</span>';
    }
    return '<div class="status-badges">' + badges + '</div>';
}

function getLatestAddedDate(breaches) {
    var latest = '';
    breaches.forEach(function(b) {
        if (b.addedDate && b.addedDate > latest) latest = b.addedDate;
    });
    return latest;
}

function updateStats(breaches) {
    var totalBreaches = breaches.length;
    var totalRecords = breaches.reduce(function(sum, b) { return sum + (b.exposedRecords || 0); }, 0);

    var industries = {};
    breaches.forEach(function(b) {
        if (b.industry) industries[b.industry] = true;
    });
    var totalIndustries = Object.keys(industries).length;

    var now = new Date();
    var cutoff = String(now.getUTCFullYear() - 1) + '-' +
        String(now.getUTCMonth() + 1).padStart(2, '0') + '-' +
        String(now.getUTCDate()).padStart(2, '0');
    var recentBreaches = breaches.filter(function(b) {
        if (!b.breachedDate) return false;
        return String(b.breachedDate).slice(0, 10) >= cutoff;
    }).length;

    $('#stat-total').text(formatWithCommas(totalBreaches));
    $('#stat-records').text(formatCompact(totalRecords));
    $('#stat-industries').text(totalIndustries);
    $('#stat-recent').text(recentBreaches);
    $('#total-count').text(formatWithCommas(totalBreaches));

    updateSEO(totalBreaches, totalIndustries, getLatestAddedDate(breaches));
}

function updateSEO(totalBreaches, totalIndustries, latestDate) {
    var count = formatWithCommas(totalBreaches);

    $('#seo-breach-count').text(count);
    $('#seo-industry-count').text(totalIndustries);

    if (latestDate) {
        var d = new Date(latestDate);
        var isoDate = d.toISOString().split('T')[0];
        var timeEl = document.querySelector('#seo-last-updated time');
        if (timeEl) {
            var lang = xonNumLocale() || document.documentElement.lang || 'en';
            var displayDate;
            try {
                displayDate = d.toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
            } catch (e) {
                displayDate = d.toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });
            }
            timeEl.setAttribute('datetime', isoDate);
            timeEl.textContent = displayDate;
        }

        var wpSchema = document.getElementById('webpage-schema');
        if (wpSchema) {
            try {
                var data = JSON.parse(wpSchema.textContent);
                data.dateModified = isoDate;
                wpSchema.textContent = JSON.stringify(data);
            } catch (e) {}
        }
    }
}

function populateIndustryFilter(breaches) {
    var industries = {};
    breaches.forEach(function(b) {
        if (b.industry) industries[b.industry] = true;
    });

    var sortedIndustries = Object.keys(industries).sort();
    var $select = $('#filter-industry');

    sortedIndustries.forEach(function(industry) {
        $select.append('<option value="' + industry + '">' + industry + '</option>');
    });
}

function populateYearFilter(breaches) {
    var years = {};
    breaches.forEach(function(b) {
        if (b.breachedDate) {
            var year = new Date(b.breachedDate).getFullYear();
            years[year] = true;
        }
    });

    var sortedYears = Object.keys(years).sort().reverse();
    var $select = $('#filter-year');

    sortedYears.forEach(function(year) {
        $select.append('<option value="' + year + '">' + year + '</option>');
    });
}

function initDataTable(breaches) {
    var tableData = breaches.map(function(breach) {
        var logoSrc = breach.logo || defaultLogo;
        var logoHtml = '<img src="' + defaultLogo + '" data-src="' + logoSrc + '" ' +
                       'alt="' + breach.breachID + '" class="breach-logo lazy-logo">';

        var hasStatic = window.XON_STATIC_BREACH_IDS && XON_STATIC_BREACH_IDS.indexOf(breach.breachID) !== -1;
        var breachHref = hasStatic ? '/breach/' + encodeURIComponent(breach.breachID) : '/breach-detail#' + encodeURIComponent(breach.breachID);
        var nameHtml = '<a href="' + breachHref + '" target="_blank" rel="noopener noreferrer" class="breach-name-link">' +
                       '<div class="breach-name">' + xonDisplayName(breach.breachID) +
                       '<i class="fas fa-chevron-right breach-chevron" aria-hidden="true"></i></div>' +
                       '<div class="breach-domain">' + (breach.domain || '-') + '</div>' +
                       '<span class="sr-only">' + xonT('opensNewTab', '(opens in new tab)') + '</span>' +
                       '</a>';

        var industryName = breach.industry || xonT('unknown', 'Unknown');
        var industryIcon = breach.industry
            ? '<img class="xr-ind" src="/static/logos/industry/' + encodeURI(breach.industry) + '.png" alt="" width="18" height="18" loading="lazy" decoding="async">'
            : '';
        var industryHtml = '<span class="industry-badge">' + industryIcon + industryName + '</span>';

        var recordsHtml = '<span class="records-count">' + formatWithCommas(breach.exposedRecords || 0) + '</span>';

        var dateHtml = '<span class="breach-date">' + formatDate(breach.breachedDate) + '</span>';

        var riskHtml = getRiskBadge(breach.passwordRisk);

        var statusHtml = getStatusBadges(breach);

        var actionsHtml = '<a href="' + breachHref + '" target="_blank" rel="noopener noreferrer" class="btn-details">' +
                          '<i class="fas fa-eye" aria-hidden="true"></i> ' + xonT('details', 'Details') + '<span class="sr-only">' + xonT('opensNewTab', '(opens in new tab)') + '</span></a>';

        var breachYear = breach.breachedDate ? new Date(breach.breachedDate).getFullYear().toString() : '';

        return {
            logo: logoHtml,
            name: nameHtml,
            industry: industryHtml,
            records: recordsHtml,
            date: dateHtml,
            risk: riskHtml,
            status: statusHtml,
            action: actionsHtml,
            _industry: breach.industry || '',
            _year: breachYear,
            _risk: breach.passwordRisk || '',
            _records: breach.exposedRecords || 0,
            _dateSort: breach.breachedDate || ''
        };
    });

    breachesTable = $('#breachesTable').DataTable({
        data: tableData,
        columns: [
            { data: 'logo', title: xonT('colLogo', "Logo"), width: "50px", orderable: false },
            { data: 'name', title: xonT('colBreach', "Breach"), width: "180px" },
            { data: 'industry', title: xonT('colIndustry', "Industry"), width: "120px" },
            { data: 'records', title: xonT('colRecords', "Records"), width: "100px", orderData: 11 },
            { data: 'date', title: xonT('colDate', "Breach Date"), width: "90px", orderData: 12 },
            { data: 'risk', title: xonT('colRisk', "Password Risk"), width: "110px" },
            { data: 'status', title: xonT('colStatus', "Status"), width: "150px", orderable: false },
            { data: 'action', title: xonT('colAction', "Action"), width: "90px", orderable: false },
            { data: '_industry', visible: false },
            { data: '_year', visible: false },
            { data: '_risk', visible: false },
            { data: '_records', visible: false },
            { data: '_dateSort', visible: false }
        ],
        order: [[4, 'desc']],
        pageLength: -1,
        lengthMenu: [[10, 25, 50, 100, -1], [10, 25, 50, 100, xonT('all', "All")]],
        language: {
            lengthMenu: xonT('dtLengthMenu', "Show _MENU_ breaches"),
            info: xonT('dtInfo', "Showing _START_ to _END_ of _TOTAL_ breaches"),
            infoEmpty: xonT('dtInfoEmpty', "No breaches found"),
            infoFiltered: xonT('dtInfoFiltered', "(filtered from _MAX_ total)"),
            paginate: {
                first: '<i class="fas fa-angle-double-left"></i>',
                last: '<i class="fas fa-angle-double-right"></i>',
                next: '<i class="fas fa-angle-right"></i>',
                previous: '<i class="fas fa-angle-left"></i>'
            }
        },
        dom: '<"top"l>rt<"bottom"ip>',
        drawCallback: function() {
            loadVisibleLogos();
        }
    });
}

function loadVisibleLogos() {
    $('.lazy-logo').each(function() {
        var $img = $(this);
        var src = $img.data('src');
        if (src && src !== defaultLogo && !$img.data('loaded')) {
            var img = new Image();
            img.onload = function() {
                $img.attr('src', src);
                $img.data('loaded', true);
            };
            img.onerror = function() {
                $img.data('loaded', true);
            };
            img.src = src;
        }
    });
}

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function updateFilterStates() {
    var controls = ['#filter-search', '#filter-industry', '#filter-year', '#filter-risk'];
    var activeCount = 0;

    controls.forEach(function(sel) {
        var $el = $(sel);
        var hasValue = $.trim($el.val() || '') !== '';
        $el.toggleClass('has-value', hasValue);
        if (hasValue) activeCount++;
    });

    $('#btn-reset').toggleClass('is-armed', activeCount > 0);

    var $count = $('#active-filter-count');
    if (activeCount > 0) {
        $count.text(activeCount + (activeCount === 1 ? ' filter active' : ' filters active')).prop('hidden', false);
    } else {
        $count.text('').prop('hidden', true);
    }
}

function applyFilters() {
    if (!breachesTable) return;

    updateFilterStates();

    var searchText = $('#filter-search').val();
    var industry = $('#filter-industry').val();
    var year = $('#filter-year').val();
    var risk = $('#filter-risk').val();

    breachesTable.columns().search('');

    breachesTable.search(searchText);

    if (industry) {
        breachesTable.column(8).search('^' + escapeRegex(industry) + '$', true, false);
    }
    if (year) {
        breachesTable.column(9).search('^' + escapeRegex(year) + '$', true, false);
    }
    if (risk) {
        breachesTable.column(10).search('^' + escapeRegex(risk) + '$', true, false);
    }

    breachesTable.draw();

    var filteredCount = breachesTable.rows({ search: 'applied' }).count();
    $('#total-count').text(formatWithCommas(filteredCount));
}

function resetFilters() {
    $('#filter-search').val('');
    $('#filter-industry').val('');
    $('#filter-year').val('');
    $('#filter-risk').val('');

    updateFilterStates();

    if (breachesTable) {
        breachesTable.search('').columns().search('').draw();
        $('#total-count').text(formatWithCommas(allBreaches.length));
    }
}

$(document).ready(function() {
    $.ajax({
        url: 'https://api.xposedornot.com/v1/breaches',
        method: 'GET',
        dataType: 'json',
        success: function(response) {
            if (response.exposedBreaches) {
                allBreaches = response.exposedBreaches;

                updateStats(allBreaches);

                populateIndustryFilter(allBreaches);
                populateYearFilter(allBreaches);

                $('#loading-overlay').hide();
                $('#table-container').show();

                initDataTable(allBreaches);

                $('#breach-directory-static').hide();
            }
        },
        error: function(xhr, status, error) {
            console.error('Failed to fetch breaches:', error);
            $('#loading-overlay').html(
                '<div class="text-center">' +
                '<i class="fas fa-exclamation-circle fa-3x" style="color: var(--danger-color);"></i>' +
                '<p class="mt-3" style="color: var(--text-secondary);">Failed to load breaches. Please try again later.</p>' +
                '</div>'
            );
        }
    });

    $('#filter-search').on('keyup', function() {
        updateFilterStates();
        clearTimeout($.data(this, 'timer'));
        var wait = setTimeout(applyFilters, 300);
        $(this).data('timer', wait);
    });

    $('#filter-industry, #filter-year, #filter-risk').on('change', applyFilters);

    $('#btn-reset').on('click', resetFilters);
});

(function () {
    var section = document.getElementById('recently-added');
    var toggle = document.getElementById('xr-toggle');
    if (!section || !toggle) return;
    section.classList.add('is-collapsed');
    toggle.hidden = false;
    toggle.addEventListener('click', function () {
        var collapsed = section.classList.toggle('is-collapsed');
        toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        toggle.textContent = toggle.getAttribute(collapsed ? 'data-more' : 'data-less');
    });
})();
