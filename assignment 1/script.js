/* ==========================================================================
   Vidyashree Honnesh — Portfolio Interactive Scripts (jQuery)
   ========================================================================== */

$(document).ready(function () {
    "use strict";

    var $window = $(window);
    var $header = $("#site-header");
    var $menuToggle = $("#menu-toggle");
    var $mobileNav = $("#mobile-nav");
    var $navLinks = $(".nav-link, .mobile-nav-link");
    var $sections = $("main section[id]");

    /* ----------------------------------------------------------------------
       1. Footer Current Year
       ---------------------------------------------------------------------- */
    $("#current-year").text(new Date().getFullYear());

    /* ----------------------------------------------------------------------
       2. Smooth Scrolling Navigation
       ---------------------------------------------------------------------- */
    $(".nav-link, .mobile-nav-link, .smooth-scroll, .brand-mark").on("click", function (e) {
        var targetId = $(this).attr("href");

        if (targetId && targetId.charAt(0) === "#") {
            var $target = $(targetId);
            if ($target.length) {
                e.preventDefault();
                var headerOffset = $header.outerHeight() || 76;
                var targetTop = $target.offset().top - headerOffset + 1;

                $("html, body").stop().animate(
                    { scrollTop: targetTop },
                    550,
                    "swing"
                );

                // Close mobile menu if open
                if ($mobileNav.is(":visible")) {
                    closeMobileMenu();
                }
            }
        }
    });

    /* ----------------------------------------------------------------------
       3. Mobile Navigation Drawer Toggle
       ---------------------------------------------------------------------- */
    function openMobileMenu() {
        $menuToggle.addClass("open").attr("aria-expanded", "true");
        $mobileNav.removeAttr("hidden").hide().slideDown(220);
    }

    function closeMobileMenu() {
        $menuToggle.removeClass("open").attr("aria-expanded", "false");
        $mobileNav.slideUp(180, function () {
            $mobileNav.attr("hidden", "hidden");
        });
    }

    $menuToggle.on("click", function () {
        if ($menuToggle.hasClass("open")) {
            closeMobileMenu();
        } else {
            openMobileMenu();
        }
    });

    $(document).on("keydown", function (e) {
        if (e.key === "Escape" && $menuToggle.hasClass("open")) {
            closeMobileMenu();
        }
    });

    /* ----------------------------------------------------------------------
       4. Active Navigation Highlighting & Header Scroll State
       ---------------------------------------------------------------------- */
    function updateActiveNavigation() {
        var scrollPos = $window.scrollTop();
        var headerOffset = ($header.outerHeight() || 76) + 40;

        // Sticky header shadow
        if (scrollPos > 16) {
            $header.addClass("scrolled");
        } else {
            $header.removeClass("scrolled");
        }

        // Determine current section in viewport
        var currentId = $sections.first().attr("id");

        $sections.each(function () {
            var $sec = $(this);
            var top = $sec.offset().top - headerOffset;
            if (scrollPos >= top) {
                currentId = $sec.attr("id");
            }
        });

        // Handle bottom of page for Contact section
        if ($window.scrollTop() + $window.height() >= $(document).height() - 20) {
            currentId = $sections.last().attr("id");
        }

        $navLinks.removeClass("active");
        $navLinks.filter('[href="#' + currentId + '"]').addClass("active");
    }

    $window.on("scroll", updateActiveNavigation);
    updateActiveNavigation();

    /* ----------------------------------------------------------------------
       5. Expertise Category Filtering
       ---------------------------------------------------------------------- */
    $(".filter-btn").on("click", function () {
        var $btn = $(this);
        var filterValue = $btn.data("filter");

        $(".filter-btn").removeClass("active").attr("aria-selected", "false");
        $btn.addClass("active").attr("aria-selected", "true");

        $(".skill-group").each(function () {
            var $group = $(this);
            var category = $group.data("category");

            if (filterValue === "all" || category === filterValue) {
                $group.removeClass("is-hidden").hide().fadeIn(220);
            } else {
                $group.addClass("is-hidden");
            }
        });
    });

    /* ----------------------------------------------------------------------
       6. Project Details Expand / Collapse
       ---------------------------------------------------------------------- */
    $(".project-toggle-btn").on("click", function () {
        var $btn = $(this);
        var $extra = $btn.closest(".project-details").find(".project-extra");
        var isExpanded = $btn.attr("aria-expanded") === "true";

        if (isExpanded) {
            $btn.attr("aria-expanded", "false").html('Key Highlights <span aria-hidden="true">+</span>');
            $extra.slideUp(200, function () {
                $extra.attr("hidden", "hidden");
            });
        } else {
            $btn.attr("aria-expanded", "true").html('Hide Highlights <span aria-hidden="true">&minus;</span>');
            $extra.removeAttr("hidden").hide().slideDown(220);
        }
    });

    /* ----------------------------------------------------------------------
       7. Scroll-Based Reveal Animations
       ---------------------------------------------------------------------- */
    var $revealElements = $(".reveal");

    if ("IntersectionObserver" in window) {
        var observer = new IntersectionObserver(
            function (entries, obs) {
                $.each(entries, function (_, entry) {
                    if (entry.isIntersecting) {
                        $(entry.target).addClass("is-visible");
                        obs.unobserve(entry.target);
                    }
                });
            },
            {
                threshold: 0.12,
                rootMargin: "0px 0px -30px 0px"
            }
        );

        $revealElements.each(function () {
            observer.observe(this);
        });
    } else {
        // Fallback for older browsers
        $revealElements.addClass("is-visible");
    }

    /* ----------------------------------------------------------------------
       8. Back to Top Button
       ---------------------------------------------------------------------- */
    $("#back-to-top").on("click", function () {
        $("html, body").stop().animate({ scrollTop: 0 }, 550, "swing");
    });
});
