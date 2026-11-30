from core.company.navigation import NavItem, build_nav, is_active


def test_a_link_is_active_on_its_own_page_and_below_it():
    assert is_active("/payroll/", "/payroll/")
    assert is_active("/payroll/", "/payroll/2026/9/")
    assert not is_active("/payroll/", "/payroll-other/")
    assert not is_active("", "/x/")


def test_the_root_link_is_active_only_on_the_root():
    assert is_active("/", "/")
    assert not is_active("/", "/payroll/")


def test_only_the_most_specific_link_is_active():
    items = build_nav([("Workspace", "/"), ("Leave", "/leave/"), ("Leave approvals", "/leave/approvals/")],
                      "/leave/approvals/")
    assert [i.active for i in items] == [False, False, True]


def test_the_parent_is_active_on_a_child_page_without_its_own_link():
    items = build_nav([("Workspace", "/"), ("Leave", "/leave/")], "/leave/request/")
    assert [i.active for i in items] == [False, True]


def test_nothing_is_active_on_an_unknown_page():
    assert not any(i.active for i in build_nav([("Workspace", "/"), ("Leave", "/leave/")], "/elsewhere/"))


def test_badges_are_capped_and_hidden_at_zero():
    assert NavItem("a", "/a/", 0).badge_text == ""
    assert NavItem("a", "/a/", 7).badge_text == "7"
    assert NavItem("a", "/a/", 250).badge_text == "99+"


def test_entries_without_a_badge_are_allowed():
    assert build_nav([("A", "/a/")], "/a/")[0].badge == 0
