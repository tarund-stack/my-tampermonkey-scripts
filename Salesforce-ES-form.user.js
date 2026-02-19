/ ==/UserScript==

(function() {
    'use strict';

    // ============== CONFIGURATION ==============
    const CONFIG = {
        SCRIPT_VERSION: '1.0',
        BUTTON_TEXT: '📝 ES Form',
        FORM_TITLE: 'ES Form - Customer Information',
        COLORS: {
            PRIMARY: '#0176d3',
            SUCCESS: '#4bca81',
            ERROR: '#ea001e',
            BACKGROUND: '#ffffff'
        },
        FORM_QUESTIONS: [
            {
                section: 'Customer Information',
                questions: [
                    { id: '1.1', text: 'Customer Name' },
                    { id: '1.2', text: 'Customer Website' },
                    { id: '1.3', text: 'Parent Company/Subsidiary' },
                    { id: '1.4', text: 'Mission/Vision Statement' },
                    { id: '1.5', text: 'Purpose for signing Enterprise Support' },
                    { id: '1.6', text: 'Executive Sponsor for Enterprise Support' }
                ]
            },
            {
                section: 'Key Stakeholders',
                questions: [
                    { id: '2.1', text: 'Key Stakeholders (Name, Role, Pro AWS?, Notes)' }
                ]
            },
            {
                section: 'Business Information',
                questions: [
                    { id: '3.1', text: 'SFDC Link' },
                    { id: '3.2', text: 'Account Plan Link' },
                    { id: '3.3', text: 'Customer Business Outcomes' },
                    { id: '3.4', text: 'NDA Signed?' },
                    { id: '3.5', text: 'Business Unit' },
                    { id: '3.6', text: 'Compliance (GDPR, PII, HIPAA Requirements)' },
                    { id: '3.7', text: 'Cloud Journey' },
                    { id: '3.8', text: 'Earnings Report' },
                    { id: '3.9', text: 'Investors' }
                ]
            },
            {
                section: 'Financial Information',
                questions: [
                    { id: '4.1', text: 'Payer Accounts' },
                    { id: '4.2', text: 'Monthly AWS Spend' },
                    { id: '4.3', text: 'Top five AWS Accounts' },
                    { id: '4.4', text: 'Top five AWS Services' },
                    { id: '4.5', text: 'RIs / Savings Plans' },
                    { id: '4.6', text: 'EDP Date and Discount' }
                ]
            },
            {
                section: 'Operation Metrics',
                questions: [
                    { id: '5.1', text: 'AWS Revenue' },
                    { id: '5.2', text: 'Support Revenue' },
                    { id: '5.3', text: 'Total Cases' },
                    { id: '5.4', text: 'Critical Cases' },
                    { id: '5.5', text: 'Support Contract Expiration' },
                    { id: '5.6', text: 'Temperature' }
                ]
            },
            {
                section: 'Projects and Operations',
                questions: [
                    { id: '6.1', text: 'Key Customer Projects (Workload and AWS Services)' }
                ]
            },
            {
                section: 'Risk / Challenges',
                questions: [
                    { id: '7.1', text: 'Risk / Challenges (Severity, Title/Area, Description, Status)' }
                ]
            },
            {
                section: 'Success Stories with AWS',
                questions: [
                    { id: '8.1', text: 'Success Stories (Title and Description)' }
                ]
            },
            {
                section: 'Additional Information',
                questions: [
                    { id: '9.1', text: 'In the News (Title and URL)' },
                    { id: '9.2', text: 'Key AWS Artifacts (Title and Workdocs Link)' }
                ]
            }
        ]
    };

    // ============== UTILITY FUNCTIONS ==============
    const Utils = {
        waitForElement: (selector, timeout = 10000) => {
            return new Promise((resolve, reject) => {
                const element = document.querySelector(selector);
                if (element) {
                    resolve(element);
                    return;
                }

                const observer = new MutationObserver(() => {
                    const element = document.querySelector(selector);
                    if (element) {
                        observer.disconnect();
                        resolve(element);
                    }
                });

                observer.observe(document.body, {
                    childList: true,
                    subtree: true
                });

                setTimeout(() => {
                    observer.disconnect();
                    reject(new Error('Element not found within timeout'));
                }, timeout);
            });
        },

        getOpportunityId: () => {
            const match = window.location.pathname.match(/Opportunity\/([a-zA-Z0-9]{18})\/view/);
            return match ? match[1] : null;
        },

        isOpportunityPage: () => {
            return window.location.href.includes('/lightning/r/Opportunity/');
        },

        getSFDCContext: () => {
            const _uw = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
            try {
                const tokenLocations = [
                    _uw.aura?.clientService?.Ac,
                    _uw.aura?.clientService?.Nc,
                    _uw.aura?.clientService?.Mc,
                    _uw.aura?.clientService?.Lc
                ];
                const auraToken = tokenLocations.find(token => token) || "";

                return {
                    auraToken: encodeURIComponent(auraToken),
                    userId: encodeURIComponent(_uw.$A?.get('$SObjectType.CurrentUser.Id') || ""),
                    auraContext: encodeURIComponent(JSON.stringify({
                        "mode": "PROD",
                        "fwuid": _uw.Aura?.app?.initConfig?.fwuid || "",
                        "app": "one:one",
                        "loaded": {"APPLICATION@markup://one:one": "vMup-hm3IezvCran53wleQ"},
                        "dn": [],
                        "globals": {"density": "VIEW_ONE"},
                        "uad": true
                    }))
                };
            } catch (error) {
                console.error("Error getting SFDC context:", error);
                return null;
            }
        },

        showNotification: (message, type = 'success') => {
            const notification = document.createElement('div');
            notification.className = `sfdc-notification sfdc-notification-${type}`;
            notification.textContent = message;
            document.body.appendChild(notification);

            setTimeout(() => {
                notification.classList.add('show');
            }, 10);

            setTimeout(() => {
                notification.classList.remove('show');
                setTimeout(() => notification.remove(), 300);
            }, 3000);
        }
    };

    // ============== API SERVICE ==============
    const ApiService = {
        hasUnifiedOperationsTag: () => {
            console.log('[ES-FORM] Checking for Unified Operations tag...');

            // Method 1: Check page text
            const allText = document.body.innerText || document.body.textContent;
            const hasTextMatch = allText.includes('Unified Operations');
            console.log('[ES-FORM] Text search result:', hasTextMatch);

            // Method 2: Check Opportunity Name field specifically
            let foundInOppName = false;
            const oppNameSelectors = [
                'lightning-formatted-text[data-output-element-id="output-field"]',
                'span[class*="uiOutputText"]',
                'h1.slds-page-header__title',
                'h1 span[class*="custom"]',
                'slot[name="primaryField"] lightning-formatted-text',
                'records-lwc-highlights-panel h1'
            ];

            oppNameSelectors.forEach(selector => {
                const elements = document.querySelectorAll(selector);
                elements.forEach(el => {
                    const text = el.textContent || el.innerText || '';
                    if (text.includes('Unified Operations')) {
                        console.log('[ES-FORM] ✓ Found "Unified Operations" in Opportunity Name:', text.substring(0, 100));
                        foundInOppName = true;
                    }
                });
            });

            // Method 3: Check DOM elements for tags
            const tagSelectors = [
                'span[title*="Unified Operations"]',
                'a[title*="Unified Operations"]',
                'lightning-formatted-text',
                'span.uiOutputText',
                'div.slds-form-element__control'
            ];

            let foundInDOM = false;
            tagSelectors.forEach(selector => {
                const elements = document.querySelectorAll(selector);
                elements.forEach(el => {
                    if (el.textContent && el.textContent.includes('Unified Operations')) {
                        console.log('[ES-FORM] ✓ Found in element:', selector, el.textContent.substring(0, 100));
                        foundInDOM = true;
                    }
                });
            });

            const result = hasTextMatch || foundInDOM || foundInOppName;
            console.log('[ES-FORM] Final tag check result:', result);
            console.log('[ES-FORM] - Text match:', hasTextMatch);
            console.log('[ES-FORM] - Opp Name match:', foundInOppName);
            console.log('[ES-FORM] - DOM match:', foundInDOM);

            return result;
        },

        updateDescriptionViaUIAPI: async (oppId, description) => {
            console.log('[API-UIAPI] Starting update via UI API');
            try {
                const url = `/services/data/v58.0/sobjects/Opportunity/${oppId}`;
                const response = await fetch(url, {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },
                    body: JSON.stringify({
                        Description: description
                    }),
                    credentials: "include"
                });

                if (response.status === 204 || response.status === 200) {
                    return { success: true };
                }

                const errorData = await response.json();
                throw new Error(errorData[0]?.message || 'Update failed via UI API');
            } catch (error) {
                console.error('[API-UIAPI] Error:', error);
                throw error;
            }
        },

        updateDescription: async (oppId, description) => {
            const context = Utils.getSFDCContext();
            if (!context || !context.auraToken) {
                throw new Error('Unable to get Salesforce context - please refresh the page');
            }

            const url = "https://aws-crm.lightning.force.com/aura?r=1&aura.RecordUi.updateRecord=1";
            const payload = {
                "actions": [{
                    "id": "123;a",
                    "descriptor": "aura://RecordUiController/ACTION$updateRecord",
                    "callingDescriptor": "UNKNOWN",
                    "params": {
                        "recordId": oppId,
                        "recordInput": {
                            "fields": {
                                "Description": description
                            }
                        }
                    }
                }]
            };

            const body = `message=${encodeURIComponent(JSON.stringify(payload))}&aura.context=${context.auraContext}&aura.token=${context.auraToken}`;

            try {
                const response = await fetch(url, {
                    method: "POST",
                    headers: {
                        "accept": "*/*",
                        "content-type": "application/x-www-form-urlencoded; charset=UTF-8"
                    },
                    body: body,
                    credentials: "include"
                });

                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }

                const text = await response.text();
                const data = JSON.parse(text.replace(/^\s*\*\//, ''));

                if (data.actions && data.actions[0] && data.actions[0].state === "SUCCESS") {
                    return { success: true };
                } else {
                    const errorMsg = data.actions?.[0]?.error?.[0]?.message || 'Update failed';
                    throw new Error(errorMsg);
                }
            } catch (error) {
                console.error("[API] Error updating description:", error);
                throw error;
            }
        },

        getCurrentDescription: async (oppId) => {
            const context = Utils.getSFDCContext();
            if (!context || !context.auraToken) {
                throw new Error('Unable to get Salesforce context');
            }

            const url = "https://aws-crm.lightning.force.com/aura?r=1&aura.RecordUi.getRecordWithFields=1";
            const payload = {
                "actions": [{
                    "id": "105;a",
                    "descriptor": "aura://RecordUiController/ACTION$getRecordWithFields",
                    "callingDescriptor": "UNKNOWN",
                    "params": {
                        "recordId": oppId,
                        "optionalFields": ["Opportunity.Description"]
                    }
                }]
            };

            const body = `message=${encodeURIComponent(JSON.stringify(payload))}&aura.context=${context.auraContext}&aura.token=${context.auraToken}`;

            try {
                const response = await fetch(url, {
                    method: "POST",
                    headers: {
                        "accept": "*/*",
                        "content-type": "application/x-www-form-urlencoded; charset=UTF-8"
                    },
                    body: body,
                    credentials: "include"
                });

                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }

                const text = await response.text();
                const data = JSON.parse(text.replace(/^\s*\*\//, ''));
                const description = data.actions?.[0]?.returnValue?.fields?.Description?.value || '';
                return description;
            } catch (error) {
                console.error("[API] Error getting description:", error);
                return '';
            }
        }
    };

    // ============== UI COMPONENTS ==============
    const UI = {
        createPopupForm: () => {
            console.log('[ES-FORM] Creating popup form with multiple questions');
            const overlay = document.createElement('div');
            overlay.id = 'es-form-popup-overlay';
            overlay.className = 'popup-overlay';
            overlay.setAttribute('data-form-type', 'es-form');

            const popup = document.createElement('div');
            popup.className = 'popup-container';

            // Build form sections HTML
            let formSectionsHTML = '';
            CONFIG.FORM_QUESTIONS.forEach((section, sectionIndex) => {
                formSectionsHTML += `
                    <div class="form-section">
                        <h3 class="section-title">${sectionIndex + 1}. ${section.section}</h3>
                        ${section.questions.map(q => `
                            <div class="form-group">
                                <label for="q-${q.id}" style="font-size: 14px; font-weight: 600; color: #181818; margin-bottom: 8px; display: block;">
                                    ${q.id}. ${q.text}
                                </label>
                                <textarea id="q-${q.id}"
                                          class="question-input"
                                          rows="3"
                                          placeholder="Enter your answer here..."
                                          data-question-id="${q.id}"></textarea>
                            </div>
                        `).join('')}
                    </div>
                `;
            });

            popup.innerHTML = `
                <div class="popup-header" style="background: #4bca81;">
                    <h2 style="color: white;">${CONFIG.FORM_TITLE}</h2>
                    <button class="close-btn" id="es-close-popup">&times;</button>
                </div>
                <div class="popup-body">
                    ${formSectionsHTML}
                    <div class="form-actions">
                        <button class="btn btn-secondary" id="es-cancel-btn">Cancel</button>
                        <button class="btn btn-primary" id="es-submit-btn">Submit</button>
                    </div>
                </div>
            `;

            overlay.appendChild(popup);
            console.log('[ES-FORM] Popup HTML created with all sections');
            return overlay;
        },

        showPopup: async () => {
            console.log('[ES-FORM] ===== SHOWING ES FORM POPUP =====');
            const oppId = Utils.getOpportunityId();
            if (!oppId) {
                Utils.showNotification('Not on an Opportunity page', 'error');
                return;
            }

            let existingOverlay = document.getElementById('es-form-popup-overlay');
            if (existingOverlay) {
                existingOverlay.remove();
            }

            const overlay = UI.createPopupForm();
            document.body.appendChild(overlay);
            console.log('[ES-FORM] Popup added to DOM');

            document.getElementById('es-close-popup').addEventListener('click', UI.hidePopup);
            document.getElementById('es-cancel-btn').addEventListener('click', UI.hidePopup);
            document.getElementById('es-submit-btn').addEventListener('click', UI.handleSubmit);

            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    UI.hidePopup();
                }
            });

            overlay.style.display = 'flex';
            console.log('[ES-FORM] Popup displayed with all questions');
        },

        hidePopup: () => {
            const overlay = document.getElementById('es-form-popup-overlay');
            if (overlay) {
                overlay.style.display = 'none';
            }
        },

        handleSubmit: async () => {
            const oppId = Utils.getOpportunityId();

            // Collect all answers
            let formattedDescription = '=== ES FORM - CUSTOMER INFORMATION ===\n\n';

            CONFIG.FORM_QUESTIONS.forEach((section, sectionIndex) => {
                formattedDescription += `${sectionIndex + 1}. ${section.section.toUpperCase()}\n`;
                formattedDescription += '='.repeat(50) + '\n\n';

                section.questions.forEach(q => {
                    const input = document.getElementById(`q-${q.id}`);
                    const value = input ? input.value.trim() : '';
                    formattedDescription += `${q.id}. ${q.text}\n`;
                    formattedDescription += `Answer: ${value || '[Not answered]'}\n\n`;
                });

                formattedDescription += '\n';
            });

            const submitBtn = document.getElementById('es-submit-btn');
            submitBtn.disabled = true;
            submitBtn.textContent = 'Saving...';

            try {
                // Try UI API first
                try {
                    await ApiService.updateDescriptionViaUIAPI(oppId, formattedDescription);
                    Utils.showNotification('ES Form saved successfully!', 'success');

                    // Show download PDF option
                    UI.showDownloadOption(formattedDescription);

                    setTimeout(() => {
                        window.location.reload();
                    }, 3000);
                    return;
                } catch (uiApiError) {
                    console.log('[Submit] UI API failed, trying Aura API...', uiApiError);
                    await ApiService.updateDescription(oppId, formattedDescription);
                    Utils.showNotification('ES Form saved successfully!', 'success');

                    // Show download PDF option
                    UI.showDownloadOption(formattedDescription);

                    setTimeout(() => {
                        window.location.reload();
                    }, 3000);
                }
            } catch (error) {
                console.error('[Submit] Both methods failed:', error);
                Utils.showNotification('Failed to save: ' + error.message, 'error');
                submitBtn.disabled = false;
                submitBtn.textContent = 'Submit';
            }
        },

        showDownloadOption: (formContent) => {
            const popup = document.querySelector('#es-form-popup-overlay .popup-container');
            if (!popup) return;

            // Replace form content with success message and download button
            const popupBody = popup.querySelector('.popup-body');
            popupBody.innerHTML = `
                <div style="text-align: center; padding: 40px 20px;">
                    <div style="font-size: 48px; color: #4bca81; margin-bottom: 20px;">✓</div>
                    <h3 style="color: #181818; margin-bottom: 10px;">Successfully Saved!</h3>
                    <p style="color: #706e6b; margin-bottom: 30px;">Your ES Form has been saved to the Description field.</p>
                    <button class="btn btn-primary" id="download-pdf-btn" style="margin-right: 10px;">
                        📄 Download PDF
                    </button>
                    <button class="btn btn-secondary" id="close-success-btn">
                        Close
                    </button>
                </div>
            `;

            document.getElementById('download-pdf-btn').addEventListener('click', () => {
                UI.generatePDF(formContent);
            });

            document.getElementById('close-success-btn').addEventListener('click', () => {
                UI.hidePopup();
                window.location.reload();
            });
        },

        generatePDF: (formContent) => {
            const oppId = Utils.getOpportunityId();
            const timestamp = new Date().toLocaleString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });

            // Create PDF content as HTML
            const pdfContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>ES Form - Customer Information</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            margin: 40px;
            line-height: 1.6;
            color: #333;
        }
        .header {
            background: #4bca81;
            color: white;
            padding: 20px;
            margin: -40px -40px 30px -40px;
        }
        .header h1 {
            margin: 0;
            font-size: 24px;
        }
        .metadata {
            background: #f3f3f3;
            padding: 15px;
            border-radius: 4px;
            margin-bottom: 30px;
        }
        .metadata p {
            margin: 5px 0;
            font-size: 14px;
        }
        .content {
            white-space: pre-wrap;
            word-wrap: break-word;
            font-size: 14px;
        }
        .footer {
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px solid #ddd;
            font-size: 12px;
            color: #706e6b;
            text-align: center;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>ES Form - Customer Information</h1>
    </div>

    <div class="metadata">
        <p><strong>Opportunity ID:</strong> ${oppId}</p>
        <p><strong>Generated:</strong> ${timestamp}</p>
    </div>

    <div class="content">${formContent.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>

    <div class="footer">
        <p>Generated by ES Form | Salesforce Opportunity Management</p>
    </div>
</body>
</html>
            `;

            // Create a blob and download
            const blob = new Blob([pdfContent], { type: 'text/html' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `ES_Form_Customer_Info_${oppId}_${Date.now()}.html`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            Utils.showNotification('Document downloaded! Open in browser and print to PDF', 'success');
        },

        createUtilityButton: () => {
            const utilityItem = document.createElement("div");
            utilityItem.classList.add("slds-utility-bar__item", "oneUtilityBarItem");

            const button = document.createElement("button");
            button.setAttribute("id", "es-form-btn");
            button.setAttribute("type", "button");
            button.classList.add("bare", "slds-button", "slds-utility-bar__action", "utilityBarButton");
            button.style.backgroundColor = CONFIG.COLORS.PRIMARY;
            button.style.cursor = "pointer";

            const buttonText = document.createElement("span");
            buttonText.classList.add("itemTitle", "slds-utility-bar__text");
            buttonText.textContent = CONFIG.BUTTON_TEXT;

            button.appendChild(buttonText);
            button.addEventListener("click", UI.showPopup);
            utilityItem.appendChild(button);

            return utilityItem;
        },

        addToUtilityBar: async () => {
            try {
                console.log('[ES-FORM] === Starting addToUtilityBar ===');

                if (document.getElementById('es-form-btn')) {
                    console.log('[ES-FORM] ❌ Button already exists, skipping');
                    return;
                }
                console.log('[ES-FORM] ✓ No existing button found');

                if (!Utils.isOpportunityPage()) {
                    console.log('[ES-FORM] ❌ Not on Opportunity page');
                    console.log('[ES-FORM] Current URL:', window.location.href);
                    return;
                }
                console.log('[ES-FORM] ✓ On Opportunity page');

                const oppId = Utils.getOpportunityId();
                if (!oppId) {
                    console.log('[ES-FORM] ❌ No Opportunity ID found');
                    return;
                }
                console.log('[ES-FORM] ✓ Opportunity ID:', oppId);

                // Check for Unified Operations tag
                const hasTag = ApiService.hasUnifiedOperationsTag();
                console.log('[ES-FORM] Checking for Unified Operations tag...');
                console.log('[ES-FORM] Page text includes "Unified Operations":', hasTag);

                if (!hasTag) {
                    console.log('[ES-FORM] ❌ No Unified Operations tag found');
                    console.log('[ES-FORM] Page text sample:', document.body.innerText.substring(0, 500));
                    return;
                }
                console.log('[ES-FORM] ✓ Unified Operations tag found!');

                console.log('[ES-FORM] Waiting for utility bar...');
                const utilityBar = await Utils.waitForElement('.oneUtilityBar ul');
                console.log('[ES-FORM] ✓ Utility bar found:', utilityBar);

                const button = UI.createUtilityButton();
                console.log('[ES-FORM] ✓ Button created:', button);

                utilityBar.appendChild(button);
                console.log('[ES-FORM] ✅ ES Form button added successfully!');
            } catch (error) {
                console.error('[ES-FORM] ❌ Failed to add button:', error);
                console.error('[ES-FORM] Error stack:', error.stack);
            }
        }
    };

    // ============== STYLES ==============
    GM_addStyle(`
        .popup-overlay {
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.5);
            z-index: 10000;
            justify-content: center;
            align-items: center;
        }

        .popup-container {
            background: ${CONFIG.COLORS.BACKGROUND};
            border-radius: 8px;
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
            width: 90%;
            max-width: 600px;
            max-height: 85vh;
            overflow: hidden;
            display: flex;
            flex-direction: column;
        }

        .popup-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 20px;
            border-bottom: 1px solid #dddbda;
            background: #f3f3f3;
        }

        .popup-header h2 {
            margin: 0;
            font-size: 18px;
            font-weight: 600;
            color: #181818;
        }

        .close-btn {
            background: none;
            border: none;
            font-size: 28px;
            cursor: pointer;
            color: #706e6b;
            padding: 0;
            width: 32px;
            height: 32px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 4px;
        }

        .close-btn:hover {
            background: #e0e0e0;
        }

        .popup-body {
            padding: 20px;
            overflow-y: auto;
        }

        .form-section {
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 2px solid #e5e5e5;
        }

        .form-section:last-of-type {
            border-bottom: none;
        }

        .section-title {
            font-size: 16px;
            font-weight: 700;
            color: #4bca81;
            margin: 0 0 16px 0;
            padding-bottom: 8px;
            border-bottom: 1px solid #dddbda;
        }

        .form-group {
            margin-bottom: 16px;
        }

        .form-group label {
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #181818;
            font-size: 14px;
        }

        .form-group textarea {
            width: 100%;
            padding: 12px;
            border: 1px solid #dddbda;
            border-radius: 4px;
            font-size: 14px;
            font-family: 'Salesforce Sans', Arial, sans-serif;
            resize: vertical;
            box-sizing: border-box;
            min-height: 200px;
        }

        .form-group textarea:focus {
            outline: none;
            border-color: ${CONFIG.COLORS.PRIMARY};
            box-shadow: 0 0 0 3px rgba(1, 118, 211, 0.1);
        }

        .form-actions {
            display: flex;
            justify-content: flex-end;
            gap: 12px;
            padding-top: 12px;
            border-top: 1px solid #dddbda;
        }

        .btn {
            padding: 10px 20px;
            border: none;
            border-radius: 4px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s;
        }

        .btn:disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }

        .btn-primary {
            background: ${CONFIG.COLORS.PRIMARY};
            color: white;
        }

        .btn-primary:hover:not(:disabled) {
            background: #014486;
        }

        .btn-secondary {
            background: white;
            color: #181818;
            border: 1px solid #dddbda;
        }

        .btn-secondary:hover {
            background: #f3f3f3;
        }

        .sfdc-notification {
            position: fixed;
            top: 80px;
            right: 20px;
            padding: 16px 24px;
            border-radius: 4px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            z-index: 10001;
            font-size: 14px;
            font-weight: 600;
            opacity: 0;
            transform: translateX(400px);
            transition: all 0.3s ease;
        }

        .sfdc-notification.show {
            opacity: 1;
            transform: translateX(0);
        }

        .sfdc-notification-success {
            background: ${CONFIG.COLORS.SUCCESS};
            color: white;
        }

        .sfdc-notification-error {
            background: ${CONFIG.COLORS.ERROR};
            color: white;
        }
    `);

    // ============== INITIALIZATION ==============
    const init = () => {
        console.log('[ES-FORM] ========================================');
        console.log('[ES-FORM] Salesforce ES Form script v1.0 loaded');
        console.log('[ES-FORM] ========================================');
        console.log('[ES-FORM] Current URL:', window.location.href);
        console.log('[ES-FORM] Is Opportunity page:', Utils.isOpportunityPage());

        if (Utils.isOpportunityPage()) {
            console.log('[ES-FORM] On Opportunity page, waiting for page to load...');
            // Wait 3 seconds for page to fully load before checking
            setTimeout(() => {
                console.log('[ES-FORM] Starting button check after delay...');
                UI.addToUtilityBar();
            }, 3000);
        }

        let lastUrl = location.href;
        let isProcessing = false;

        new MutationObserver(() => {
            const url = location.href;
            if (url !== lastUrl && !isProcessing) {
                lastUrl = url;
                console.log('[ES-FORM] URL changed to:', url);

                if (Utils.isOpportunityPage()) {
                    isProcessing = true;
                    console.log('[ES-FORM] Navigated to Opportunity page, waiting...');
                    setTimeout(() => {
                        UI.addToUtilityBar().finally(() => {
                            isProcessing = false;
                        });
                    }, 3000);
                } else {
                    const existingButton = document.getElementById('es-form-btn');
                    if (existingButton) {
                        existingButton.closest('.oneUtilityBarItem')?.remove();
                        console.log('[ES-FORM] Removed ES Form button');
                    }
                }
            }
        }).observe(document, { subtree: true, childList: true });
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
